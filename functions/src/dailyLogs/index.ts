import { REGION } from "../callable";
import { recordFoundingLog } from "../founding";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import { db, FIRESTORE_DATABASE_ID } from "../db";
import { FieldValue } from "firebase-admin/firestore";
import { summaryProgress, summaryStatus } from "./rollup";


async function deletePhotos(photoUrls: string[]) {
  if (!photoUrls || !Array.isArray(photoUrls) || photoUrls.length === 0) return;
  const bucket = admin.storage().bucket();
  for (const photoUrl of photoUrls) {
    try {
      const urlObj = new URL(photoUrl);
      const pathPos = urlObj.pathname.indexOf('/o/');
      if (pathPos !== -1) {
        const fileParams = urlObj.pathname.substring(pathPos + 3);
        const filePath = decodeURIComponent(fileParams);
        await bucket.file(filePath).delete().catch(e => {
          // Ignore if it's already deleted (404)
          console.error("Failed to delete photo from storage", e);
        });
      }
    } catch (e) {
      console.error("Error parsing photo URL", photoUrl, e);
    }
  }
}

async function handleDailyLogRollup(
  projectId: string,
  taskId: string,
  logsPath: string,
  taskRef: admin.firestore.DocumentReference
) {
  const allLogsSnap = await db.collection(logsPath).where("taskId", "==", taskId).get();
  const allLogs = allLogsSnap.docs.map((d) => d.data() as any);

  if (allLogs.length === 0) {
    // If all logs deleted, we don't strictly have to reset, but let's be safe
    // The prompt says "recomputes [...] actualEndDate [...] cleared if none."
    const taskSnap = await taskRef.get();
    if (taskSnap.exists) {
      const currentTask = taskSnap.data() || {};
      let nextStatus = currentTask.status || "Pending";
      if (nextStatus === "Completed" || nextStatus === "In Progress") {
        nextStatus = "Pending";
      }

      await taskRef.update({
        progress: 0,
        actualStartDate: FieldValue.delete(),
        actualEndDate: FieldValue.delete(),
        status: nextStatus,
      });
    }
    return;
  }

  // 1. actualStartDate: earliest workDate
  let actualStart = allLogs[0].workDate;
  for (const log of allLogs) {
    if (log.workDate < actualStart) {
      actualStart = log.workDate;
    }
  }

  // 2. actualEndDate: LATEST completing entry's workDate
  const completingEntries = allLogs.filter((log) => log.markComplete || log.progressPercent === 100);
  let actualEnd: string | null = null;
  if (completingEntries.length > 0) {
    // Sort descending by workDate
    const sortedCompletions = completingEntries.sort((a, b) => timeKey(b.workDate).localeCompare(timeKey(a.workDate)));
    actualEnd = sortedCompletions[0].workDate;
  }

  // 3. progress: latest workDate (tie-break createdAt desc)
  const sortedLogsDesc = [...allLogs].sort((a, b) => {
    // timeKey: some logs carry a Timestamp rather than an ISO string, and
    // .localeCompare on one throws -- see src/lib/timeKey.ts.
    return timeKey(b.workDate).localeCompare(timeKey(a.workDate)) ||
      timeKey(b.createdAt).localeCompare(timeKey(a.createdAt));
  });
  const currentProgress = sortedLogsDesc[0].progressPercent;

  // 4. status auto advance
  const taskSnap = await taskRef.get();
  if (!taskSnap.exists) return; // Task got deleted
  const taskData = taskSnap.data() || {};

  let currentStatus = taskData.status || "Pending";
  if (currentProgress > 0 && currentStatus === "Pending") {
    currentStatus = "In Progress";
  }
  if (currentProgress >= 100 || sortedLogsDesc[0].markComplete) {
    currentStatus = "Completed";
  } else if (currentStatus === "Completed" && currentProgress < 100) {
    // In case of correction undoing completion
    currentStatus = "In Progress";
  }

  const updates: any = {
    progress: currentProgress,
    actualStartDate: actualStart,
    status: currentStatus,
  };

  if (actualEnd) {
    updates.actualEndDate = actualEnd;
  } else {
    updates.actualEndDate = FieldValue.delete();
  }

  await taskRef.update(updates);
  await rollUpAncestors(taskRef);
}

/**
 * Carry a task's new progress up to its summary tasks (see rollup.ts). Walks
 * the parent chain, bounded so a malformed cycle cannot loop.
 */
async function rollUpAncestors(taskRef: admin.firestore.DocumentReference) {
  const tasks = taskRef.parent;
  let snap = await taskRef.get();
  for (let depth = 0; depth < 12; depth++) {
    const parentId = snap.exists ? (snap.data() as any)?.parentId : null;
    if (!parentId) return;
    const parentRef = tasks.doc(parentId);
    const [parentSnap, kids] = await Promise.all([parentRef.get(), tasks.where("parentId", "==", parentId).get()]);
    if (!parentSnap.exists) return;
    const progress = summaryProgress(kids.docs.map((d) => d.data() as any));
    const current = parentSnap.data() as any;
    await parentRef.update({ progress, status: summaryStatus(progress, current.status) });
    snap = await parentRef.get();
  }
}

async function handleInventoryRollup(
  logsPath: string,
  inventoryPath: string,
  beforeData: any,
  afterData: any
) {
  const materialsToUpdate = new Set<string>();

  if (beforeData?.materials) {
    beforeData.materials.forEach((m: any) => {
      if (m.materialId) materialsToUpdate.add(m.materialId);
    });
  }
  if (afterData?.materials) {
    afterData.materials.forEach((m: any) => {
      if (m.materialId) materialsToUpdate.add(m.materialId);
    });
  }

  if (materialsToUpdate.size === 0) return;

  const allLogsSnap = await db.collection(logsPath).get();

  const consumptionByMaterial = new Map<string, number>();
  for (const matId of materialsToUpdate) {
    consumptionByMaterial.set(matId, 0);
  }

  for (const doc of allLogsSnap.docs) {
    const data = doc.data();
    if (data.materials && Array.isArray(data.materials)) {
      for (const m of data.materials) {
        if (m.materialId && materialsToUpdate.has(m.materialId)) {
          const curr = consumptionByMaterial.get(m.materialId) || 0;
          consumptionByMaterial.set(m.materialId, curr + (m.quantity || 0));
        }
      }
    }
  }

  const batch = db.batch();
  for (const [matId, totalConsumed] of consumptionByMaterial.entries()) {
    const invRef = db.doc(`${inventoryPath}/${matId}`);
    batch.update(invRef, { consumed: totalConsumed });
  }

  await batch.commit().catch(e => console.error("Error committing inventory updates", e));
}

export const onProjectDailyLogWritten = onDocumentWritten(
  // Bound to the app's NAMED Firestore database. A v2 trigger with no
  // `database` option binds to "(default)" instead, where it never fires --
  // both the client and the Admin SDK use firestoreDatabaseId, so nothing
  // this listens for ever lands in "(default)".
  {
    document: "projects/{projectId}/dailyLogs/{logId}",
    region: REGION, database: FIRESTORE_DATABASE_ID,
  },
  async (event: any) => {
    const { projectId } = event.params;
    const beforeData = event.data?.before?.data();
    const afterData = event.data?.after?.data();
    const logData = afterData || beforeData;
    if (!logData) return;

    if (!afterData && beforeData?.photoUrls) {
      // Document was deleted. Clean up storage files.
      await deletePhotos(beforeData.photoUrls);
    }

    const logsPath = `projects/${projectId}/dailyLogs`;
    const inventoryPath = `projects/${projectId}/inventory`;

    if (logData.taskId) {
      const taskRef = db.doc(`projects/${projectId}/tasks/${logData.taskId}`);
      await handleDailyLogRollup(projectId, logData.taskId, logsPath, taskRef);
    }
    // A log moved to another task: the task it left is recomputed too.
    if (beforeData?.taskId && afterData?.taskId && beforeData.taskId !== afterData.taskId) {
      await handleDailyLogRollup(projectId, beforeData.taskId, logsPath, db.doc(`projects/${projectId}/tasks/${beforeData.taskId}`));
    }
    
    await handleInventoryRollup(logsPath, inventoryPath, beforeData, afterData);
  }
);

export const onOrgDailyLogWritten = onDocumentWritten(
  {
    document: "organizations/{orgId}/projects/{projectId}/dailyLogs/{logId}",
    region: REGION, database: FIRESTORE_DATABASE_ID,
  },
  async (event: any) => {
    const { orgId, projectId } = event.params;
    const beforeData = event.data?.before?.data();
    const afterData = event.data?.after?.data();
    const logData = afterData || beforeData;
    if (!logData) return;

    if (!afterData && beforeData?.photoUrls) {
      // Document was deleted. Clean up storage files.
      await deletePhotos(beforeData.photoUrls);
    }

    const logsPath = `organizations/${orgId}/projects/${projectId}/dailyLogs`;
    const inventoryPath = `organizations/${orgId}/projects/${projectId}/inventory`;

    // A new log counts towards Founding 100 (5 logs in the first 14 days).
    if (!beforeData && afterData) {
      await recordFoundingLog(orgId).catch((e) => console.error("Founding log count failed", e));
    }

    if (logData.taskId) {
      const taskRef = db.doc(`organizations/${orgId}/projects/${projectId}/tasks/${logData.taskId}`);
      await handleDailyLogRollup(projectId, logData.taskId, logsPath, taskRef);
    }
    // A log moved to another task (edited in Reports): the task it left is recomputed too.
    if (beforeData?.taskId && afterData?.taskId && beforeData.taskId !== afterData.taskId) {
      await handleDailyLogRollup(projectId, beforeData.taskId, logsPath, db.doc(`organizations/${orgId}/projects/${projectId}/tasks/${beforeData.taskId}`));
    }

    await handleInventoryRollup(logsPath, inventoryPath, beforeData, afterData);
  }
);

/** ISO string for an ISO string or a Firestore Timestamp; mirrors src/lib/timeKey.ts. */
function timeKey(v: unknown): string {
  if (typeof v === "string") return v;
  if (v && typeof v === "object") {
    const o = v as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof o.toDate === "function") return o.toDate().toISOString();
    const s = o.seconds ?? o._seconds;
    if (typeof s === "number") return new Date(s * 1000).toISOString();
  }
  return "";
}

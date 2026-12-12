import React, { useState, useRef, useEffect, useMemo } from "react";
import { useBilledLogGuard } from "../hooks/useBilledLogGuard";
import { useQueryClient } from "@tanstack/react-query";
import { orderTasksByWbs } from "../lib/wbsOrder";
import { motion, AnimatePresence } from "motion/react";
import {
  useSaveDailyLog,
  useDailyLogsQuery,
  getTenantPath,
  useUpdateDailyLog,
} from "../hooks/useDailyLogs";
import { useProjectData } from "../hooks/useProjectData";
import { DailyLogEntry, EquipmentItem, InventoryItem, LaborRateCard, Task } from "../types";
import {
  X,
  Calendar,
  Plus,
  Trash as Trash2,
  CheckCircle as CheckCircle2,
  Microphone as Mic,
  Camera,
  Image as ImageIcon,
  CircleNotch as Loader2,
  Truck,
} from "@phosphor-icons/react";
import { useTasksQuery } from "../hooks/queries";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";
import { updateDoc, setDoc, doc, collection, addDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuthStore } from "../store";
import { compressImage } from "../utils/imageCompressor";
import { useTranslation } from "../i18n";
import { confirmDialog, toast } from "../lib/feedback";
import { Tooltip } from "./Tooltip";
import { newestLogFirst } from "../lib/timeKey";
import { sameDayLogs, whoSaved } from "../lib/duplicateLog";
import { useCanSeeMoney } from "../lib/moneyAccess";
import { isVariableLumpSum, usableInDailyLog } from "../lib/labourCost";
import { equipmentCost, equipmentLineUsed, isEquipmentLumpSum, EQUIPMENT_LUMP_SUM } from "../lib/equipmentLine";
import { WeekLogGrid, dayLabel } from "./WeekLogGrid";
import { buildWeekLogs, copyDayTo, copyLines, dayProgress, emptyLines, isSunday, mondayOf, shiftWeek, weekDates, weekMaterialTotals, type WeekDay } from "../lib/weekLog";

interface DailyLogEntryScreenProps {
  projectId: string;
  taskId?: string | null;
  editLog?: DailyLogEntry | null;
  onClose: () => void;
}

export const DailyLogEntryScreen: React.FC<DailyLogEntryScreenProps> = ({
  projectId,
  taskId,
  editLog,
  initialDate,
  onClose,
}) => {
  const { t } = useTranslation();
  const seeMoney = useCanSeeMoney(); // equipment cost is money (lib/moneyAccess.ts)
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    editLog?.taskId || taskId || "",
  );
  const [workDate, setWorkDate] = useState<string>(
    editLog?.workDate || initialDate ||
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
        new Date(),
      ),
  );
  const [progressPercent, setProgressPercent] = useState<number>(
    editLog?.progressPercent || 0,
  );
  const [markComplete, setMarkComplete] = useState<boolean>(
    editLog?.markComplete || false,
  );
  const [materials, setMaterials] = useState<DailyLogEntry["materials"]>(
    editLog?.materials || [],
  );
  const [labour, setLabour] = useState<DailyLogEntry["labour"]>(
    editLog?.labour || [],
  );
  const [equipment, setEquipment] = useState<NonNullable<DailyLogEntry["equipment"]>>(
    editLog?.equipment || [],
  );
  // Inline "+ New equipment" quick-add, so the first log isn't blocked by an
  // empty master list.
  const [showNewEquipment, setShowNewEquipment] = useState(false);
  const [newEquipmentName, setNewEquipmentName] = useState("");
  const [newEquipmentOwnership, setNewEquipmentOwnership] =
    useState<EquipmentItem["ownership"]>("Owned");
  const [newEquipmentHourly, setNewEquipmentHourly] = useState("");
  const [newEquipmentDaily, setNewEquipmentDaily] = useState("");
  const [savingEquipment, setSavingEquipment] = useState(false);
  const [note, setNote] = useState<string>(editLog?.note || "");
  // For edits, we'll just track new photos and existing photos separately
  const [existingPhotos, setExistingPhotos] = useState<string[]>(
    editLog?.photoUrls || [],
  );
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoThumbnails, setPhotoThumbnails] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);

  // "A whole week": one log per worked day, saved through the same path as a
  // single log (lib/weekLog.ts). Only for new logs; an edit is one day.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [mode, setMode] = useState<"day" | "week">("day");
  const [weekStart, setWeekStart] = useState<string>(() => mondayOf(initialDate || today));
  const freshWeek = (start: string): WeekDay[] =>
    weekDates(start).map((date) => ({ date, worked: !isSunday(date) && date <= today, ...emptyLines() }));
  const [weekDays, setWeekDays] = useState<WeekDay[]>(() => freshWeek(mondayOf(initialDate || today)));
  // The day whose labour, materials and equipment are in the editors below.
  // Each day has its own; switching days stores the open one first.
  const [activeDay, setActiveDay] = useState(0);
  const [weekEnd, setWeekEnd] = useState<number | null>(null);
  const [weekSaving, setWeekSaving] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const user = useAuthStore((state) => state.user);

  const { data: rawTasks = [] } = useTasksQuery(projectId);
  const tasks = rawTasks.filter(
    (t) => t.type !== "Summary" && !t.isSystemGenerated,
  );
  const currentTask = tasks.find((t) => t.id === selectedTaskId);

  const [selectedLocation, setSelectedLocation] = useState<string>("");

  const locations = useMemo(() => {
    const locs = new Set<string>();
    tasks.forEach((t) => {
      if (t.location) {
        locs.add(t.location);
      } else {
        locs.add("General / Site-wide");
      }
    });
    return Array.from(locs).sort();
  }, [tasks]);

  useEffect(() => {
    if (selectedTaskId && tasks.length > 0) {
      const taskObj = tasks.find((t) => t.id === selectedTaskId);
      const loc = taskObj?.location || "General / Site-wide";
      setSelectedLocation(loc);
    }
  }, [selectedTaskId, tasks]);

  const { data: existingLogs = [] } = useDailyLogsQuery(
    projectId,
    selectedTaskId,
  );

  const latestLog = [...existingLogs].sort((a, b) => {
    return newestLogFirst(a, b);
  })[0];

  // Already logged for this task on this day: usually the same report sent
  // twice (by two people, or once from the bot and once here).
  const sameDay = sameDayLogs(existingLogs, selectedTaskId, workDate, editLog?.id);
  const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  // Where the task stood before the week: its latest log dated before it.
  const weekFrom = useMemo(() => {
    const before = existingLogs
      .filter((l) => typeof l.workDate === "string" && l.workDate < weekStart)
      .sort((a, b) => String(b.workDate).localeCompare(String(a.workDate)));
    return Number(before[0]?.progressPercent) || 0;
  }, [existingLogs, weekStart]);
  const weekTarget = Math.max(weekFrom, weekEnd ?? weekFrom);
  const weekProgress = useMemo(
    () => dayProgress({ days: weekDays, fromProgress: weekFrom, toProgress: weekTarget, markComplete }),
    [weekDays, weekFrom, weekTarget, markComplete],
  );
  // Days of this week the task already has a log for.
  const weekLogged = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of weekDays) {
      const same = sameDayLogs(existingLogs, selectedTaskId, d.date);
      if (same.length > 0) m.set(d.date, `${Number(same[0].progressPercent) || 0}% by ${whoSaved(same[0])}`);
    }
    return m;
  }, [weekDays, existingLogs, selectedTaskId]);
  // The week with the open day's editors written back into it.
  const committedDays = (): WeekDay[] =>
    weekDays.map((d, i) => (i === activeDay ? { ...d, ...copyLines({ materials, labour, equipment }) } : d));
  const openDay = (days: WeekDay[], i: number) => {
    const l = copyLines(days[i]);
    setMaterials(l.materials);
    setLabour(l.labour);
    setEquipment(l.equipment);
    setActiveDay(i);
  };
  const selectDay = (i: number) => {
    if (i === activeDay) return;
    const ds = committedDays();
    setWeekDays(ds);
    openDay(ds, i);
  };
  const copyOpenDayTo = (targets: number[]) => {
    if (targets.length === 0) return;
    setWeekDays(copyDayTo(committedDays(), activeDay, targets));
    toast.success(`Copied ${dayLabel(weekDays[activeDay].date)} to ${targets.length === 1 ? dayLabel(weekDays[targets[0]].date) : `${targets.length} days`}.`);
  };
  const nextWorkedDay = weekDays.findIndex((d, i) => i > activeDay && d.worked);
  const changeWeek = (start: string) => {
    if (!start) return;
    const ds = freshWeek(start);
    setWeekStart(start);
    setWeekDays(ds);
    openDay(ds, Math.max(0, ds.findIndex((d) => d.worked)));
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files) as File[];
      const newThumbnails = files.map((f) => URL.createObjectURL(f));
      setPhotos([...photos, ...files]);
      setPhotoThumbnails([...photoThumbnails, ...newThumbnails]);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(photos.filter((_, i) => i !== index));
    setPhotoThumbnails(photoThumbnails.filter((_, i) => i !== index));
  };

  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition)
      return toast.error(t("dlog.speechUnsupported"));

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + " ";
        }
      }
      if (finalTranscript) {
        setNote(
          (prev) =>
            prev +
            (prev.endsWith(" ") || prev === "" ? "" : " ") +
            finalTranscript,
        );
      }
    };

    recognition.onerror = () => setIsRecording(false);
    recognition.onend = () => setIsRecording(false);

    recognition.start();
    setIsRecording(true);
  };

  const { data: globalInventory = [] } = useProjectData<InventoryItem>(
    projectId,
    "inventory",
  );
  const { data: rateCards = [] } = useProjectData<LaborRateCard>(
    projectId,
    "labor_rate_cards",
  );
  const { data: equipmentMaster = [] } = useProjectData<EquipmentItem>(
    projectId,
    "equipment",
  );
  // Where an equipment line's cost goes: a labour contractor's RA bill, or a
  // direct cost head (lib/equipmentLine.ts). Heads are money: hidden from
  // roles that do not see it (the query returns nothing for them).
  const { data: allSuppliers = [] } = useProjectData<any>(projectId, "suppliers");
  const contractors = allSuppliers.filter((v: any) => ["Labor", "Both"].includes(v.type));
  const { data: costHeads = [] } = useProjectData<any>(projectId, "cost_heads");

  const queryClient = useQueryClient();
  const billedGuard = useBilledLogGuard(projectId);
  const saveMutation = useSaveDailyLog(projectId);
  const updateMutation = useUpdateDailyLog(projectId);

  // Initialize progress with last known progress
  React.useEffect(() => {
    if (latestLog && progressPercent === 0 && !markComplete && !editLog) {
      setProgressPercent(latestLog.progressPercent);
    }
  }, [latestLog, editLog]);

  const handleAddMaterial = () => {
    setMaterials([
      ...materials,
      { materialId: "", name: "", quantity: 0, unit: "" },
    ]);
  };

  const updateMaterial = (index: number, field: string, value: any) => {
    const newItems = [...materials];
    if (field === "materialId") {
      const invItem = globalInventory.find((i) => i.id === value);
      newItems[index] = {
        ...newItems[index],
        materialId: value,
        name: invItem?.name || "",
        unit: invItem?.unit || "",
      };
    } else {
      newItems[index] = { ...newItems[index], [field]: value };
    }
    setMaterials(newItems);
  };

  const handleAddLabor = () => {
    setLabour([...labour, { roleId: "", roleName: "", headcount: 0 }]);
  };

  const updateLabor = (index: number, field: string, value: any) => {
    const newItems = [...labour];
    if (field === "roleId") {
      const role = rateCards.find((r) => r.id === value);
      // Switching between a per-head role and a lump sum: clear the other field.
      const lump = isVariableLumpSum(role);
      newItems[index] = {
        ...newItems[index],
        roleId: value,
        roleName: role?.role || "",
        headcount: lump ? 0 : newItems[index].headcount,
        amount: lump ? newItems[index].amount : undefined,
      };
    } else {
      newItems[index] = { ...newItems[index], [field]: value };
    }
    setLabour(newItems);
  };

  const handleAddEquipment = () => {
    // Nothing in the project's equipment list yet: an empty dropdown has
    // nothing to pick, so open the quick-add instead.
    if (equipmentMaster.length === 0) {
      setShowNewEquipment(true);
      return;
    }
    setEquipment([
      ...equipment,
      { equipmentId: "", name: "", unit: "hours", quantity: 0 },
    ]);
  };

  const updateEquipment = (index: number, field: string, value: any) => {
    const newItems = [...equipment];
    if (field === "equipmentId") {
      const item = equipmentMaster.find((e) => e.id === value);
      newItems[index] = {
        ...newItems[index],
        equipmentId: value,
        name: item?.name || "",
        ownership: item?.ownership,
      };
    } else {
      newItems[index] = { ...newItems[index], [field]: value };
    }
    // Snapshot the applicable rate (by unit) and cost for display. The cost
    // rollup recomputes independently from the master, so this is indicative.
    // A lump sum's rate IS the amount typed for that day (quantity 1).
    const line = newItems[index];
    const master = equipmentMaster.find((e) => e.id === line.equipmentId);
    if (field === "unit") {
      if (value === EQUIPMENT_LUMP_SUM) { line.quantity = 1; line.rate = 0; }
      else if (isEquipmentLumpSum({ unit: equipment[index]?.unit })) { line.quantity = 0; }
    }
    if (!isEquipmentLumpSum(line)) {
      line.rate = line.unit === "days" ? master?.dailyRate ?? 0 : master?.hourlyRate ?? 0;
    }
    line.cost = equipmentCost(line, isEquipmentLumpSum(line) ? null : { hourlyRate: master?.hourlyRate ?? 0, dailyRate: master?.dailyRate ?? 0 });
    setEquipment(newItems);
  };

  const equipmentTotal = equipment.reduce((s, e) => s + (e.cost || 0), 0);

  const saveNewEquipment = async () => {
    const name = newEquipmentName.trim();
    if (!name || !user) return;
    try {
      setSavingEquipment(true);
      const equipmentPath = getTenantPath(user, projectId, "equipment");
      if (!equipmentPath) return;
      const hourly = parseFloat(newEquipmentHourly);
      const daily = parseFloat(newEquipmentDaily);
      const item: Omit<EquipmentItem, "id"> = {
        name,
        ownership: newEquipmentOwnership,
        ...(isNaN(hourly) ? {} : { hourlyRate: hourly }),
        ...(isNaN(daily) ? {} : { dailyRate: daily }),
      };
      const ref = await addDoc(collection(db, equipmentPath), { ...item, createdAt: new Date().toISOString() });
      // The equipment list is fetched once and cached (not live), so the new
      // machine never reached the dropdown until a reload: put it in the
      // cache now, refresh it from the server, and pick it on the log.
      const added: EquipmentItem = { id: ref.id, ...item };
      queryClient.setQueriesData<EquipmentItem[]>({ queryKey: ["projectData", projectId, "equipment"] }, (old) =>
        old && !old.some((e) => e.id === added.id) ? [...old, added] : old,
      );
      queryClient.invalidateQueries({ queryKey: ["projectData", projectId, "equipment"] });
      const unit: "hours" | "days" = added.hourlyRate === undefined && added.dailyRate !== undefined ? "days" : "hours";
      const rate = (unit === "days" ? added.dailyRate : added.hourlyRate) ?? 0;
      const line = { equipmentId: added.id, name: added.name, ownership: added.ownership, unit, quantity: 0, rate, cost: 0 };
      setEquipment((rows) => {
        const empty = rows.findIndex((r) => !r.equipmentId);
        return empty >= 0 ? rows.map((r, i) => (i === empty ? { ...line, quantity: r.quantity || 0, cost: rate * (r.quantity || 0) } : r)) : [...rows, line];
      });
      toast.success(`${added.name} added. Enter how long it was used.`);
      setNewEquipmentName("");
      setNewEquipmentOwnership("Owned");
      setNewEquipmentHourly("");
      setNewEquipmentDaily("");
      setShowNewEquipment(false);
    } catch (err) {
      console.error("Failed to add equipment", err);
      toast.error(t("dlog.failedAddEquipment"));
    } finally {
      setSavingEquipment(false);
    }
  };

  const handleWeekSubmit = async () => {
    const logs = buildWeekLogs({
      projectId,
      taskId: selectedTaskId,
      days: committedDays(),
      fromProgress: weekFrom,
      toProgress: weekTarget,
      markComplete,
      equipmentRates: Object.fromEntries(equipmentMaster.map((e) => [e.id, { hourlyRate: e.hourlyRate, dailyRate: e.dailyRate }])),
      note,
    });
    if (logs.length === 0) {
      toast.error("Tick at least one day worked.");
      return;
    }

    const repeats = logs.filter((l) => weekLogged.has(l.workDate));
    if (repeats.length > 0) {
      const ok = await confirmDialog({
        title: "Some days are already logged",
        body: `${currentTask?.name || "This task"} already has a log on ${repeats.map((l) => fmtDay(l.workDate)).join(", ")}.\n\nSaving adds another log on those days. Untick them to skip, or go back and edit the earlier logs instead.`,
        confirmLabel: "Save anyway",
        cancelLabel: "Go back",
      });
      if (!ok) return;
    }

    const short = Array.from(weekMaterialTotals(logs).entries())
      .map(([id, used]) => {
        const item = globalInventory.find((i) => i.id === id) as any;
        if (!item) return null;
        const available = (Number(item.quantity) || 0) - (Number(item.consumed) || 0);
        return used > available ? `${item.name}: using ${used} ${item.unit || ""} this week, only ${Math.max(0, available)} in stock` : null;
      })
      .filter(Boolean) as string[];
    if (short.length > 0) {
      const ok = await confirmDialog({
        title: "More than you have in stock",
        body: `${short.join("\n")}\n\nSave anyway? Stock will show as negative until a goods receipt or a stock count corrects it.`,
        confirmLabel: "Save anyway",
        cancelLabel: "Go back",
      });
      if (!ok) return;
    }

    // One at a time, in date order, so a failure stops cleanly and says
    // exactly which days were saved.
    let saved = 0;
    try {
      for (const log of logs) {
        setWeekSaving(`${saved + 1} of ${logs.length}`);
        await saveMutation.mutateAsync(log);
        saved++;
      }
      toast.success(`Saved ${saved} day${saved === 1 ? "" : "s"} for ${currentTask?.name || "the task"}.`);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error(
        saved > 0
          ? `Saved ${saved} of ${logs.length} days, up to ${fmtDay(logs[saved - 1].workDate)}. ${fmtDay(logs[saved].workDate)} and later were not saved: try those again.`
          : t("dlog.failedSave"),
      );
      if (saved > 0) setWeekDays((ds) => ds.map((d) => (d.date <= logs[saved - 1].workDate ? { ...d, worked: false } : d)));
    } finally {
      setWeekSaving("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTaskId) return;
    if (mode === "week" && !editLog) return handleWeekSubmit();

    // A log already on a certified RA bill: say what changing its labour,
    // task or date means for the contractor's next bill (lib/raReconcile.ts).
    if (editLog) {
      const key = (l: { taskId?: string; workDate?: any; labour?: any[] }) =>
        JSON.stringify([l.taskId, l.workDate, (l.labour || []).map((x) => [x.roleId, Number(x.headcount) || 0, Number(x.amount) || 0])]);
      const changed = key(editLog) !== key({ taskId: selectedTaskId, workDate, labour: labour.filter((l) => l.roleId && (l.headcount > 0 || (l.amount || 0) > 0)) });
      if (changed && !(await billedGuard(editLog, "edit"))) return;
    }

    // Consuming more than the stock on hand was accepted silently: 500 bags
    // against 45 in stock booked the cost of all 500. It can be legitimate
    // (stock not yet entered), so ask rather than block. An edit only counts
    // the increase over what this log already consumed.
    const short = materials
      .filter((m) => m.materialId && m.quantity > 0)
      .map((m) => {
        const item = globalInventory.find((i) => i.id === m.materialId) as any;
        if (!item) return null;
        const already = (editLog?.materials || []).find((x) => x.materialId === m.materialId)?.quantity || 0;
        const available = (Number(item.quantity) || 0) - (Number(item.consumed) || 0) + already;
        return m.quantity > available ? `${item.name}: using ${m.quantity} ${item.unit || ""}, only ${Math.max(0, available)} in stock` : null;
      })
      .filter(Boolean) as string[];
    if (sameDay.length > 0) {
      const last = sameDay[0];
      const ok = await confirmDialog({
        title: "Already logged for this day",
        body: `${currentTask?.name || "This task"} already has ${sameDay.length === 1 ? "a log" : `${sameDay.length} logs`} for ${fmtDay(workDate)}: ${Number(last.progressPercent) || 0}%, by ${whoSaved(last)}.\n\nSaving adds another log for the same day. If it is the same work, go back and edit the earlier log instead.`,
        confirmLabel: "Save anyway",
        cancelLabel: "Go back",
      });
      if (!ok) return;
    }

    if (short.length > 0) {
      const ok = await confirmDialog({
        title: "More than you have in stock",
        body: `${short.join("\n")}\n\nSave anyway? Stock will show as negative until a goods receipt or a stock count corrects it.`,
        confirmLabel: "Save anyway",
        cancelLabel: "Go back",
      });
      if (!ok) return;
    }

    try {
      const payload = {
        taskId: selectedTaskId,
        projectId,
        workDate,
        progressPercent: markComplete ? 100 : progressPercent,
        markComplete,
        materials: materials.filter((m) => m.materialId && m.quantity > 0),
        labour: labour.filter((l) => l.roleId && (l.headcount > 0 || (l.amount || 0) > 0)).map((l) => (l.amount ? l : { roleId: l.roleId, roleName: l.roleName, headcount: l.headcount })),
        equipment: equipment.filter(equipmentLineUsed),
        note,
      };

      let currentLogId = "";

      if (editLog) {
        currentLogId = editLog.id;
        await updateMutation.mutateAsync({
          id: editLog.id,
          updates: { ...payload },
          oldLog: editLog,
        });
      } else {
        const newLog = await saveMutation.mutateAsync(payload);
        currentLogId = newLog.id;
      }

      onClose();

      // 2. Async upload
      if (photos.length > 0 && user) {
        const tenantPathLogs = getTenantPath(user, projectId, `dailyLogs`);
        if (!tenantPathLogs) return;

        const storage = getStorage();
        const urls: string[] = [];

        for (let i = 0; i < photos.length; i++) {
          try {
            const file = photos[i];
            const compressed = await compressImage(file, 1600, 0.7);
            const name = `photo_${Date.now()}_${i}.jpg`;
            const sRef = storageRef(
              storage,
              `${tenantPathLogs}/${currentLogId}/${name}`,
            );

            await uploadBytes(sRef, compressed);
            const url = await getDownloadURL(sRef);
            urls.push(url);
          } catch (error) {
            console.error("Photo upload failed", error);
            // Flag failure without losing text entry
          }
        }

        if (urls.length > 0) {
          const logRef = doc(db, tenantPathLogs, currentLogId);
          await setDoc(logRef, {
            photoUrls:
              editLog && existingPhotos ? [...existingPhotos, ...urls] : urls,
          }, { merge: true });
        }
      }
    } catch (err) {
      console.error(err);
      toast.error(t("dlog.failedSave"));
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-ink/80 backdrop-blur-sm z-[200]"
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        className="fixed inset-x-0 bottom-0 z-[201] max-h-[95vh] h-full md:h-auto bg-surface md:rounded-t-[40px] flex flex-col shadow-2xl overflow-hidden max-w-3xl mx-auto"
      >
        <div className="flex justify-between items-center p-6 border-b border-divider bg-surface sticky top-0 z-10 shrink-0">
          <div>
            <h2 className="text-xl font-black text-ink tracking-tight mb-1">
              {editLog ? t("dlog.editTitle") : mode === "week" ? "Log a Week's Work" : t("dlog.newTitle")}
            </h2>
            <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">
              {editLog ? t("dlog.editSubtitle") : mode === "week" ? "One log for each day worked" : t("dlog.newSubtitle")}
            </p>
          </div>
          <button aria-label={t("common.close")}
            type="button"
            onClick={onClose}
            className="p-3 bg-panel hover:bg-divider rounded-full transition text-ink cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto w-full">
          <form
            id="daily-log-form"
            onSubmit={handleSubmit}
            className="p-6 md:p-8 space-y-8 w-full max-w-full"
          >
            {!editLog && (
              <div role="tablist" aria-label="Log one day or a whole week" className="grid grid-cols-2 gap-1 bg-panel p-1 rounded-xl border border-divider">
                {([["day", "One day"], ["week", "A whole week"]] as const).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={mode === k}
                    onClick={() => setMode(k)}
                    className={`py-2.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${mode === k ? "bg-surface-dark text-white shadow-sm" : "text-ink-muted hover:text-ink"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {!taskId && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-black text-ink-muted uppercase tracking-widest">
                    {t("dlog.selectLocation")}
                  </label>
                  <select
                    value={selectedLocation}
                    onChange={(e) => {
                      setSelectedLocation(e.target.value);
                      setSelectedTaskId("");
                    }}
                    className="w-full bg-panel p-4 rounded-xl border border-divider text-sm font-bold text-ink outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">{t("dlog.chooseLocation")}</option>
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-ink-muted uppercase tracking-widest">
                    {t("dlog.selectTask")}
                  </label>
                  <select
                    required
                    disabled={!selectedLocation}
                    value={selectedTaskId}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                    className="w-full bg-panel p-4 rounded-xl border border-divider text-sm font-bold text-ink outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">
                      {!selectedLocation ? t("dlog.chooseLocationFirst") : t("dlog.chooseTask")}
                    </option>
                    {orderTasksByWbs(
                      tasks.filter((t) => {
                        const loc = t.location || "General / Site-wide";
                        return loc === selectedLocation;
                      }),
                    ).map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.indentedName}
                        {row.context ? ` — ${row.context}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {editLog && !taskId && selectedTaskId && editLog.taskId && selectedTaskId !== editLog.taskId && (
              <p className="text-xs font-semibold text-warning bg-warning/10 border border-warning/25 rounded-xl p-3 -mt-4">
                This log moves from "{tasks.find((x) => x.id === editLog.taskId)?.name || "its task"}" to "{currentTask?.name || "the chosen task"}". Both tasks' progress is recalculated. Check the progress % below: it is the progress of the new task.
              </p>
            )}

            {taskId && currentTask && (
              <div className="bg-warning/12 p-4 rounded-xl border border-warning/25">
                <span className="text-[10px] font-black uppercase tracking-widest text-primary-strong block mb-1">
                  {t("dlog.loggingForTask")}
                </span>
                <span className="text-sm font-bold text-warning block">
                  {currentTask.name}
                </span>
              </div>
            )}

            {mode === "week" && !editLog ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="space-y-2">
                    <label htmlFor="week-start" className="text-xs font-black text-ink-muted uppercase tracking-widest flex items-center gap-2">
                      <Calendar className="w-4 h-4" /> Week starting
                    </label>
                    <input
                      id="week-start"
                      type="date"
                      required
                      value={weekStart}
                      onChange={(e) => changeWeek(e.target.value)}
                      className="bg-panel p-3 rounded-xl border border-divider text-sm font-bold text-ink outline-none focus:ring-2 focus:ring-primary font-mono"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => changeWeek(shiftWeek(weekStart, -1))} className="px-3 py-2 text-xs font-bold text-ink-muted bg-panel border border-divider rounded-lg hover:text-ink cursor-pointer">Last week</button>
                    <button type="button" onClick={() => changeWeek(mondayOf(today))} className="px-3 py-2 text-xs font-bold text-ink-muted bg-panel border border-divider rounded-lg hover:text-ink cursor-pointer">This week</button>
                  </div>
                </div>

                <div className="bg-panel rounded-2xl p-5 border border-divider space-y-4">
                  <div className="flex justify-between items-end">
                    <label htmlFor="week-end-progress" className="text-xs font-black text-ink-muted uppercase tracking-widest">
                      Progress at the end of the week
                    </label>
                    <span className="text-xl font-black text-primary-strong font-mono">{markComplete ? 100 : weekTarget}%</span>
                  </div>
                  <input
                    id="week-end-progress"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={markComplete ? 100 : weekTarget}
                    onChange={(e) => setWeekEnd(parseInt(e.target.value))}
                    disabled={markComplete}
                    className="w-full h-2 bg-divider rounded-lg appearance-none cursor-pointer accent-primary disabled:opacity-50"
                  />
                  <p className="text-[10px] text-ink-muted font-bold">
                    {weekFrom > 0 ? `Was ${weekFrom}% before this week. ` : ""}Each day rises evenly to this figure; type a day's own figure in the table to change it.
                  </p>
                  <div className="pt-3 border-t border-divider flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <span className="text-sm font-bold text-ink block">Finished this week</span>
                      <span className="text-[10px] text-ink-muted font-bold">The last day worked is saved at 100% and marks the task complete.</span>
                    </div>
                    <button
                      type="button"
                      aria-pressed={markComplete}
                      aria-label="Finished this week"
                      onClick={() => setMarkComplete(!markComplete)}
                      className={`shrink-0 w-14 h-8 rounded-full flex items-center transition-colors px-1 ${markComplete ? "bg-success justify-end" : "bg-divider justify-start"}`}
                    >
                      <div className="w-6 h-6 bg-surface rounded-full shadow-sm" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-black text-ink-muted uppercase tracking-widest">The week, day by day</p>
                  <WeekLogGrid
                    days={weekDays}
                    active={activeDay}
                    activeLines={{ materials, labour, equipment }}
                    onSelect={selectDay}
                    onToggle={(i, worked) => setWeekDays((ds) => ds.map((d, j) => (j === i ? { ...d, worked } : d)))}
                    onProgress={(i, v) => setWeekDays((ds) => ds.map((d, j) => (j === i ? { ...d, progress: v } : d)))}
                    progress={weekProgress}
                    logged={weekLogged}
                  />
                  <p className="text-[10px] text-ink-muted font-bold">
                    Each day has its own labour, materials and equipment: tap a day, enter what was used that day below, then go to the next. Untick a day with no work.
                  </p>
                </div>

                <div className="sticky top-0 z-[5] -mx-6 md:-mx-8 px-6 md:px-8 py-3 bg-surface/95 backdrop-blur border-y border-divider flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-black text-ink">
                    {dayLabel(weekDays[activeDay].date)}
                    <span className="block text-[10px] font-bold text-ink-muted uppercase tracking-widest">Labour, materials and equipment for this day</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" disabled={nextWorkedDay < 0} onClick={() => copyOpenDayTo([nextWorkedDay])}
                      className="px-3 py-2 text-[11px] font-bold text-ink-muted bg-panel border border-divider rounded-lg hover:text-ink cursor-pointer disabled:opacity-40">
                      Copy to next day
                    </button>
                    <button type="button" onClick={() => copyOpenDayTo(weekDays.map((d, i) => (d.worked && i !== activeDay ? i : -1)).filter((i) => i >= 0))}
                      className="px-3 py-2 text-[11px] font-bold text-ink-muted bg-panel border border-divider rounded-lg hover:text-ink cursor-pointer">
                      Copy to all days
                    </button>
                    <button type="button" disabled={nextWorkedDay < 0} onClick={() => selectDay(nextWorkedDay)}
                      className="px-3 py-2 text-[11px] font-bold text-on-primary bg-primary rounded-lg hover:bg-primary-deep cursor-pointer disabled:opacity-40">
                      Next day →
                    </button>
                  </div>
                </div>
              </div>
            ) : (<>
            <div className="space-y-2">
              <label className="text-xs font-black text-ink-muted uppercase tracking-widest flex items-center gap-2">
                <Calendar className="w-4 h-4" /> {t("dlog.workDate")}
              </label>
              <input
                type="date"
                required
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="w-full bg-panel p-4 rounded-xl border border-divider text-sm font-bold text-ink outline-none focus:ring-2 focus:ring-primary font-mono"
              />
              <p className="text-[10px] text-ink-muted font-bold ml-1">
                {t("dlog.workDateHint")}
              </p>
              {sameDay.length > 0 && (
                <p role="status" className="text-xs font-bold text-warning bg-warning/10 rounded-xl px-3 py-2">
                  Already logged for this task on {fmtDay(workDate)}
                  {sameDay.length > 1 ? ` (${sameDay.length} times)` : ""}: {Number(sameDay[0].progressPercent) || 0}%, by {whoSaved(sameDay[0])}. Saving adds another log for the same day.
                </p>
              )}
            </div>

            <div className="bg-panel rounded-2xl p-6 border border-divider space-y-6">
              <div className="flex justify-between items-end mb-2">
                <label className="text-xs font-black text-ink-muted uppercase tracking-widest">
                  {t("dlog.cumulativeProgress")}
                </label>
                <span className="text-xl font-black text-primary-strong font-mono">
                  {markComplete ? 100 : progressPercent}%
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={markComplete ? 100 : progressPercent}
                onChange={(e) => setProgressPercent(parseInt(e.target.value))}
                disabled={markComplete}
                className="w-full h-2 bg-divider rounded-lg appearance-none cursor-pointer accent-primary disabled:opacity-50"
              />
              {latestLog && (
                <p className="text-[10px] text-ink-muted font-bold text-right italic">
                  {t("dlog.wasOn", { pct: latestLog.progressPercent, date: latestLog.workDate })}
                </p>
              )}

              <div className="pt-4 border-t border-divider flex items-center justify-between">
                <div>
                  <span className="text-sm font-bold text-ink block">
                    {t("dlog.markComplete")}
                  </span>
                  <span className="text-[10px] text-ink-muted font-bold">
                    {t("dlog.markCompleteHint")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMarkComplete(!markComplete)}
                  className={`w-14 h-8 rounded-full flex items-center transition-colors px-1 ${markComplete ? "bg-success justify-end" : "bg-divider justify-start"}`}
                >
                  <div className="w-6 h-6 bg-surface rounded-full shadow-sm" />
                </button>
              </div>
            </div>
            </>)}

            {/* Materials */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-ink-muted uppercase tracking-widest">
                  {t("dlog.materialsConsumed")}{mode === "week" && !editLog ? ` · ${dayLabel(weekDays[activeDay].date)}` : ""}
                </label>
                <button
                  type="button"
                  onClick={handleAddMaterial}
                  className="text-primary-strong text-xs font-bold hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {t("dlog.addMaterial")}
                </button>
              </div>
              {materials.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <select
                    value={m.materialId}
                    onChange={(e) =>
                      updateMaterial(i, "materialId", e.target.value)
                    }
                    className="flex-[2] bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none"
                  >
                    <option value="">{t("dlog.selectMaterial")}</option>
                    {globalInventory.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.name} ({inv.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder={t("dlog.qty")}
                    min="0.1"
                    step="0.1"
                    value={m.quantity || ""}
                    onChange={(e) =>
                      updateMaterial(i, "quantity", parseFloat(e.target.value))
                    }
                    className="flex-1 w-20 bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none font-mono"
                  />
                  <Tooltip label={"Remove material row"}>
                    <button aria-label="Remove material row"
                      type="button"
                      onClick={() =>
                        { setMaterials(materials.filter((_, idx) => idx !== i)); }
                      }
                      className="p-3 text-danger bg-danger/8 rounded-lg shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Tooltip>
                </div>
              ))}
            </div>

            {/* Labor */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-ink-muted uppercase tracking-widest">
                  {t("dlog.laborDeployed")}{mode === "week" && !editLog ? ` · ${dayLabel(weekDays[activeDay].date)}` : ""}
                </label>
                <button
                  type="button"
                  onClick={handleAddLabor}
                  className="text-primary-strong text-xs font-bold hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {t("dlog.addLabor")}
                </button>
              </div>
              {labour.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <select
                    value={l.roleId}
                    onChange={(e) => updateLabor(i, "roleId", e.target.value)}
                    className="flex-[2] bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none"
                  >
                    <option value="">{t("dlog.selectRole")}</option>
                    {/* Per-head roles, and variable lump sums (an amount per log); older fixed lump sums count on their own (lib/labourCost.ts). */}
                    {rateCards.filter(usableInDailyLog).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.role}{isVariableLumpSum(r) ? " (lump sum)" : ""}
                      </option>
                    ))}
                  </select>
                  {isVariableLumpSum(rateCards.find((r) => r.id === l.roleId)) ? (
                    <input
                      type="number"
                      placeholder="₹ amount"
                      aria-label={`Lump sum amount for ${l.roleName || "this work"} (₹)`}
                      min="1"
                      step="1"
                      value={l.amount || ""}
                      onChange={(e) => updateLabor(i, "amount", Math.max(0, parseFloat(e.target.value) || 0))}
                      className="flex-1 w-24 bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none font-mono"
                    />
                  ) : (
                  <input
                    type="number"
                    placeholder={t("dlog.count")}
                    min="0.1"
                    step="0.1"
                    value={l.headcount || ""}
                    onChange={(e) =>
                      // To one decimal: 2.5 = two and a half shifts.
                      updateLabor(i, "headcount", Math.round(parseFloat(e.target.value) * 10) / 10)
                    }
                    className="flex-1 w-20 bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none font-mono"
                  />
                  )}
                  <Tooltip label={"Remove labour row"}>
                    <button aria-label="Remove labour row"
                      type="button"
                      onClick={() =>
                        { setLabour(labour.filter((_, idx) => idx !== i)); }
                      }
                      className="p-3 text-danger bg-danger/8 rounded-lg shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Tooltip>
                </div>
              ))}
            </div>

            {/* Equipment */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-ink-muted uppercase tracking-widest flex items-center gap-2">
                  <Truck className="w-4 h-4" /> {t("dlog.equipmentUsed")}{mode === "week" && !editLog ? ` · ${dayLabel(weekDays[activeDay].date)}` : ""}
                </label>
                <button
                  type="button"
                  onClick={handleAddEquipment}
                  className="text-primary-strong text-xs font-bold hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {t("dlog.addEquipment")}
                </button>
              </div>
              {equipment.map((eq, i) => (
                <div key={i} className="space-y-1.5">
                <div className="flex gap-2">
                  <select
                    value={eq.equipmentId}
                    onChange={(e) =>
                      updateEquipment(i, "equipmentId", e.target.value)
                    }
                    className="flex-[2] min-w-0 bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none"
                  >
                    <option value="">{t("dlog.selectEquipment")}</option>
                    {equipmentMaster.map((em) => (
                      <option key={em.id} value={em.id}>
                        {em.name} ({em.ownership})
                      </option>
                    ))}
                  </select>
                  {isEquipmentLumpSum(eq) ? (
                    <input
                      type="number"
                      placeholder="₹ amount"
                      aria-label={`Lump sum amount for ${eq.name || "this equipment"} (₹)`}
                      min="1"
                      step="1"
                      value={eq.rate || ""}
                      onChange={(e) => updateEquipment(i, "rate", Math.max(0, parseFloat(e.target.value) || 0))}
                      className="flex-1 w-20 bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none font-mono"
                    />
                  ) : (
                  <input
                    type="number"
                    placeholder={t("dlog.qty")}
                    min="0.5"
                    step="0.5"
                    value={eq.quantity || ""}
                    onChange={(e) =>
                      updateEquipment(i, "quantity", parseFloat(e.target.value))
                    }
                    className="flex-1 w-16 bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none font-mono"
                  />
                  )}
                  <select
                    value={eq.unit}
                    onChange={(e) => updateEquipment(i, "unit", e.target.value)}
                    className="w-28 shrink-0 bg-panel p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none"
                  >
                    <option value="hours">{t("dlog.hrs")}</option>
                    <option value="days">{t("dlog.days")}</option>
                    <option value={EQUIPMENT_LUMP_SUM}>Lump sum</option>
                  </select>
                  <Tooltip label={"Remove equipment row"}>
                    <button aria-label="Remove equipment row"
                      type="button"
                      onClick={() =>
                        { setEquipment(equipment.filter((_, idx) => idx !== i)); }
                      }
                      className="p-3 text-danger bg-danger/8 rounded-lg shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Tooltip>
                </div>
                {/* Whose cost it is (lib/equipmentLine.ts). */}
                <div className="flex flex-wrap items-center gap-2 pl-1">
                  <span className="text-[10px] font-black uppercase tracking-widest text-ink-muted">Charge to</span>
                  <select
                    aria-label={`Charge ${eq.name || "this equipment"} to`}
                    value={eq.chargeTo?.kind === "contractor" ? `c:${eq.chargeTo.vendorId}` : eq.chargeTo?.kind === "head" ? `h:${eq.chargeTo.headId}` : ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      const items = [...equipment];
                      if (v.startsWith("c:")) {
                        const c = contractors.find((x: any) => x.id === v.slice(2));
                        items[i] = { ...items[i], chargeTo: { kind: "contractor", vendorId: v.slice(2), vendorName: c?.name || "" } };
                      } else if (v.startsWith("h:")) {
                        const h = costHeads.find((x: any) => x.id === v.slice(2));
                        items[i] = { ...items[i], chargeTo: { kind: "head", headId: v.slice(2), headName: h?.name || "" } };
                      } else {
                        items[i] = { ...items[i], chargeTo: null };
                      }
                      setEquipment(items);
                    }}
                    className="flex-1 min-w-[10rem] bg-panel px-3 py-2 rounded-lg border border-divider text-xs font-bold text-ink outline-none"
                  >
                    <option value="">Project (equipment cost)</option>
                    {contractors.length > 0 && (
                      <optgroup label="Contractor's RA bill">
                        {contractors.map((c: any) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}
                      </optgroup>
                    )}
                    {costHeads.length > 0 && (
                      <optgroup label="Direct cost head">
                        {costHeads.map((h: any) => <option key={h.id} value={`h:${h.id}`}>{h.name}</option>)}
                      </optgroup>
                    )}
                  </select>
                  {eq.chargeTo?.kind === "contractor" && (
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-ink-muted cursor-pointer">
                      <input
                        type="checkbox"
                        className="w-3.5 h-3.5 accent-primary"
                        checked={!!eq.chargeTo.withMargin}
                        onChange={(e) => {
                          const items = [...equipment];
                          const ct = items[i].chargeTo;
                          if (ct?.kind === "contractor") items[i] = { ...items[i], chargeTo: { ...ct, withMargin: e.target.checked } };
                          setEquipment(items);
                        }}
                      />
                      Add contractor margin
                    </label>
                  )}
                </div>
                </div>
              ))}

              {equipment.length > 0 && (
                <div className="flex justify-between items-center px-1">
                  {equipment.some((e) => e.equipmentId && !(e.cost && e.cost > 0)) ? (
                    <span className="text-[10px] font-bold text-primary">
                      {t("dlog.setRateHint")}
                    </span>
                  ) : (
                    <span />
                  )}
                  {seeMoney && <span className="text-xs font-black text-ink font-mono">
                    {t("dlog.equipmentTotal", { amount: equipmentTotal.toLocaleString("en-IN") })}
                  </span>}
                </div>
              )}

              {/* Inline quick-add for the equipment master */}
              {showNewEquipment ? (
                <div className="bg-panel/60 rounded-xl border border-divider p-3 space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      autoFocus
                      placeholder={t("dlog.equipmentNamePlaceholder")}
                      value={newEquipmentName}
                      onChange={(e) => setNewEquipmentName(e.target.value)}
                      className="flex-[2] min-w-0 bg-surface p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none"
                    />
                    <select
                      value={newEquipmentOwnership}
                      onChange={(e) =>
                        setNewEquipmentOwnership(
                          e.target.value as EquipmentItem["ownership"],
                        )
                      }
                      className="w-28 shrink-0 bg-surface p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none"
                    >
                      <option value="Owned">{t("dlog.owned")}</option>
                      <option value="Rented">{t("dlog.rented")}</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder={t("dlog.perHourOptional")}
                      value={newEquipmentHourly}
                      onChange={(e) => setNewEquipmentHourly(e.target.value)}
                      className="flex-1 min-w-0 bg-surface p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none font-mono"
                    />
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder={t("dlog.perDayOptional")}
                      value={newEquipmentDaily}
                      onChange={(e) => setNewEquipmentDaily(e.target.value)}
                      className="flex-1 min-w-0 bg-surface p-3 rounded-lg border border-divider text-xs font-bold text-ink outline-none font-mono"
                    />
                  </div>
                  <p className="text-[10px] text-ink-muted font-bold">
                    {t("dlog.rateRollupHint")}
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewEquipment(false);
                        setNewEquipmentName("");
                      }}
                      className="px-3 py-2 text-xs font-bold text-ink-muted hover:bg-divider rounded-lg"
                    >
                      {t("common.cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={saveNewEquipment}
                      disabled={!newEquipmentName.trim() || savingEquipment}
                      className="px-3 py-2 text-xs font-bold text-on-primary bg-primary hover:bg-primary-deep rounded-lg disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {savingEquipment ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      {t("dlog.saveToList")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNewEquipment(true)}
                  className="text-[10px] font-bold text-ink-muted hover:text-ink flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {t("dlog.newEquipment")}
                </button>
              )}
            </div>

            <div className="space-y-2 relative">
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-black text-ink-muted uppercase tracking-widest">
                  {t("dlog.noteOptional")}
                </label>
                <button
                  type="button"
                  onClick={toggleRecording}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] md:text-xs font-bold transition-colors ${
                    isRecording
                      ? "bg-danger/8 text-danger animate-pulse"
                      : "bg-panel text-ink-muted hover:bg-divider"
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  {isRecording ? t("dlog.recording") : t("dlog.dictate")}
                </button>
              </div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="w-full bg-panel p-4 rounded-xl border border-divider text-sm font-bold text-ink outline-none focus:ring-2 focus:ring-primary resize-none"
                placeholder={t("dlog.notePlaceholder")}
              />
              {mode === "week" && !editLog && (
                <p className="text-[10px] text-ink-muted font-bold">The note is saved on each day's log. To add site photos, open a day's log afterwards.</p>
              )}
            </div>

            {!(mode === "week" && !editLog) && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <label className="text-xs font-black text-ink-muted uppercase tracking-widest">
                  {t("dlog.sitePhotos")}
                </label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-panel hover:bg-divider text-ink px-4 py-2 rounded-xl text-[10px] md:text-xs font-bold flex items-center gap-2 apple-transition border border-divider shadow-sm"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {t("dlog.captureUpload")}
                </button>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handlePhotoSelect}
                />
              </div>

              {photoThumbnails.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {photoThumbnails.map((thumb, idx) => (
                    <div
                      key={idx}
                      className="relative aspect-square rounded-xl bg-panel border border-divider group overflow-hidden shadow-sm"
                    >
                      <img
                        src={thumb}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <Tooltip label={"Remove photo"}>
                        <button aria-label="Remove photo"
                          type="button"
                          onClick={() => removePhoto(idx)}
                          className="absolute top-1 right-1 p-1 bg-surface-dark/60 hover:bg-danger text-white rounded-lg backdrop-blur-md transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}

            {/* Safe area block for mobile scrolling */}
            <div className="h-12 border-none"></div>
          </form>
        </div>

        <div className="p-6 bg-surface border-t border-divider shrink-0">
          <button
            form="daily-log-form"
            type="submit"
            disabled={saveMutation.isPending || !!weekSaving || !selectedTaskId}
            className="w-full bg-primary text-on-primary rounded-2xl py-4 text-sm font-bold shadow-lg hover:bg-primary-deep active:scale-95 transition flex justify-center items-center gap-2 disabled:opacity-50"
          >
            {weekSaving ? (
              `Saving day ${weekSaving}…`
            ) : saveMutation.isPending ? (
              t("dlog.saving")
            ) : mode === "week" && !editLog ? (
              <>
                <CheckCircle2 className="w-5 h-5" /> {(() => { const n = weekDays.filter((d) => d.worked).length; return `Save ${n} day${n === 1 ? "" : "s"}`; })()}
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5" /> {t("dlog.submitLog")}
              </>
            )}
          </button>
        </div>
      </motion.div>
    </>
  );
};

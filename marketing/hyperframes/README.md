# HyperFrames reels

Reels made with HyperFrames (HeyGen, Apache-2.0): HTML + GSAP rendered to video,
frame by frame. One folder per reel; `index.html` mounts one scene per file in
`compositions/`. GSAP and the Manrope font are bundled in `assets/` (no network
at render). Screens are real captures of the demo build; music is the repo's own
score (`marketing/music/score.py`).

Install the skill (once per machine): copy `skills/hyperframes`, `hyperframes-cli`,
`hyperframes-registry` and `media-use` from github.com/heygen-com/hyperframes into
`~/.claude/skills/`. Then, in a reel's folder:

    node ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs check --json --safe-zone reels
    node ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs render -q delivery -o renders/<name>-raw.mp4
    ffmpeg -i renders/<name>-raw.mp4 -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11,volume=-2.2dB" -c:a aac -b:a 192k renders/<name>.mp4

Copy the final mp4 into the week folder named in its `schedule.json`.

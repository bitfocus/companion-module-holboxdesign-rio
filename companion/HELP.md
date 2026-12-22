## Holbox Design — Rio

Controls **Rio**, the live video software by Holbox Design: deck of clips, cue list, Preview, Plate, timeline, audio desk, stopwatches, texts and outputs.

Rio for Windows and macOS: [holboxdesign.com/rio](https://holboxdesign.com/rio) — API reference: [holboxdesign.com/rio#api](https://holboxdesign.com/rio#api).

Needs **Companion 5.0 or later**.

### Setup

1. In Rio: **Options › Connections › HTTP**. Note one of the IP addresses of the computer and the HTTP port (7001 by default).
2. In Companion: add a **Holbox Design: Rio** connection, enter that IP address and port.
3. The connection turns green when Rio answers. Rio 0.6 or later is needed for the button feedbacks and variables; the actions marked “Rio 0.7” or “Rio 0.7.2” need that version (an older Rio ignores them, a warning appears in the log).

Same computer as Companion: keep `127.0.0.1`. Another computer: allow Rio in its firewall (Windows, or the firewall of an antivirus).

### Actions

- **GO**, GO back, GO next, Panic, FTB, Blackout
- **Cues**: fire or stop a cue by its number (a cue of a group as numbered in Rio: 3.1, Rio 0.7.2); put the playhead on a cue without starting anything (Rio 0.7.2); pause / resume, restart what the cues play
- **Deck**: **media (layer × column)** — on press: play now, add to / remove from the Preview, or play at the next loop start; play a clip (layer × column), now or at the next loop start (Rio 0.7.2); play a column; show a deck; pause / restart what the deck plays; **scroll the deck** one or more columns / layers (Rio 0.7.9 — the knobs of a Stream Deck + turn it)
- **Monitor**: a monitor of Rio watches a deck cell (monitor × layer × column) — its camera live, or its media in a loop, without sound; nothing goes to the Preview or on air (Rio 0.7.5)
- **Preview**: CUT, FADE; (Rio 0.7) SWAP with what is on air (with or without the layer fade), clear, add / remove a clip
- **Layers**: clear, mute, solo, fade, opacity, live only, speed; **autoplay** of a layer (Rio 0.7.9: each clip's own setting, loop, once, autopilot left / right / random) and each **video effect** of a layer on / off (Rio 0.7.9)
- **Timeline**: play, pause, stop, VALIDATE the hold, select and play, switch from the deck to a timeline (live), go to a second, back to the deck
- **Director view**: inset message
- **Audio**: volume (up to 200 % = +6 dB on buses, inputs and PFL; above 100 %: Rio 0.7.2), volume in dB (Rio 0.7.2), mute and PFL of the Master, of each bus (bus 1 = Media) and of each input; send level of a strip to an aux, SEND ON AUX (Rio 0.7.2); audio effect on / off (Rio 0.7.2); tap tempo of a delay effect, or of every delay (Rio 0.7)
- **Stopwatches**: start, pause, start / pause, reset, restart from zero
- **Text sources**: next / previous text, show text k — **PDF**: next, previous, first, last, page n — of the PDF on screen (top layer), or of the PDF of a deck cell: layer × column, on air or waiting in the Preview (Rio 0.7.5)
- **Plate** (Rio 0.7.6): send live (cut), send live with a fade (the duration set in Rio, or one set on the button), **PANIC** of the Plate (Rio 0.7.7: everything it puts on air fades out, then nothing; twice: cut now; Send brings it back), duration of the send fade (set, or add / remove), Direct on / off; **looks** of the Plate (Rio 0.7.7: load a look in the preparation, or send it live with the fade or cut; next / previous look; Rio 0.7.9: a look picked by its **number** — the number left of its name in Rio, which stays the same when the looks are reordered — to play it, load it, or show it in the **Preview** of the Plate); **eye** of an element (staged: goes live with the next send) and **F** of an element (fades on air at once); **groups** of the Plate (Rio 0.7.8: next / previous element of a group — staged, or on air at once with the fade —, eye or F of a whole group; a group is picked by its name, so a group renamed in Rio needs its buttons set again); the Plate's own **speed** (set, or multiply) and **BPM** (set, tap, ÷2, ×2, beat 1, take the BPM of the deck) — separate from the deck's
- **Tempo**: BPM, tap, ÷2, ×2, beat 1 — global speed — image master
- **Video outputs**: all on / off; one output open / close (Rio 0.7.2)
- **Custom command**: any address of the Rio API (Rio › Options › Companion)

Dropdowns list the names of your show (cues, layers, columns, effects, outputs…) and accept a typed number too.

### Feedbacks

**Deck** (layer × column): media on air (green) · media waiting in the Preview (blue) · empty cell (grey text) — each with its own style, which can be changed or inverted — and **media name** (a value, used by the Media and Monitor buttons through `$(local:label)`; Rio 0.7.5, an older Rio gives `L2·C3`).

**Monitor: watches this cell (monitor × layer × column)** — violet while the monitor shows this cell (Rio 0.7.5). **PDF: name (layer × column)** — a value, used by the PDF buttons through `$(local:pdf)`.

Media, Monitor and PDF buttons placed with module 1.1.0 keep working with their old feedbacks (at the end of the list, “— buttons placed with 1.1.0”); drop the preset again to get the new ones.

**Plate** (Rio 0.7.6): changes waiting to be sent live (blinking, for the Send buttons) · Direct on · look on air · look loaded in the preparation (Rio 0.7.7) · look shown in the Preview of the Plate (Rio 0.7.9) · element hidden (eye) · element faded out (F) · whole group hidden, element shown in a group (Rio 0.7.8) · the name of the element written on the button (follows a rename in Rio).

**Tempo**: TAP flashes on each beat (of the deck, or of the Plate) · speed not ×1 (deck or Plate).

Cue running · cue is the next GO · layer playing · clip playing · layer muted / solo / live only · autoplay of a layer, video effect of a layer on (Rio 0.7.9) · Preview not empty / something on a layer / this clip in the Preview · timeline playing / waiting for VALIDATE · audio strip muted / in PFL · audio effect on · stopwatch running / countdown finished · all outputs started · one output open · blackout · FTB · cues or deck paused · Rio connected.

### Variables

`connected`, `rio_version`, `session`, `cue_playhead_number`, `cue_playhead_name`, `cue_next_number`, `cue_next_name`, `cues_running`, `timeline_name`, `timeline_time`, `timeline_remaining`, `timeline_state`, `timeline_hold`, `bpm`, `speed`, `master`, `sound`, `deck`, `preview`, `preview_count`, `blackout`, `ftb`, `outputs`, `pfl_volume`, `plate_speed`, `plate_bpm`, `plate_fade`, `plate_pending`, `plate_direct`, `plate_look`, `plate_look_live`, and per item: `layer_<n>_name` (follows a rename in Rio), `layer_<n>_clip`, `layer_<n>_remaining`, `layer_<n>_opacity`, `clock_<n>`, `clock_<n>_name`, `text_<n>`, `text_<n>_item`, `bus_<n>_volume`, `input_<n>_volume`, `plate_group_<n>` (element shown in group n of the Plate, from the top) and `plate_group_<n>_name` (Rio 0.7.8).

### Presets

Show control (with pause / restart of the cues and of the deck), Preview (CUT, FADE, SWAP, clear, what waits in it), timeline, deck, deck scroll (◀ ▶ ▲ ▼ buttons, and a columns knob and a layers knob for a Stream Deck +, Rio 0.7.9), monitors, layers (mute, clear, solo, fade, live only — the layer name on the button follows a rename in Rio), layers: autoplay and video effects (one button per autoplay mode and per video effect of each layer, Rio 0.7.9), audio desk (mute and PFL of every strip, TAP of the delays, every effect on / off), tempo (TAP flashing on the beat, speed shown — ×1 on press), Plate (send live, send with a fade, PANIC, next / previous look live, look on air, fade ±0.5 s, Direct, speed, BPM: TAP flashing on the Plate's beat, ÷2, ×2, beat 1, take the deck's BPM), Plate elements (eye and F of each element, with its name), Plate looks (one button per look: sends it live with the fade — green on air, blue loaded in the preparation, purple in the Preview; its name follows a rename in Rio; and Play / Preview look by number, Rio 0.7.9), Plate groups (per group: previous / next element staged, next element on air with the fade, eye of the group — the element shown is written on the buttons), video outputs one by one, texts, PDF (previous / next page: set `layer` and `column` on the button to pick the PDF — 0 / 0 = the PDF on screen; its name is written on the button).

### The Media button (deck)

One preset for every media of the deck: **Deck › Media (layer × column)**, in three versions — play now, add to / remove from the Preview, play at the next loop start. Drop one on a button, click the button, then set **`layer`** and **`column`** under **Preset variables** (a button placed **Linked**, the default) or under **Local variables** (a button placed as a **Copy**). The action and the feedback both read them, so they are set once.

- `press` says what a press does: `play`, `preview` or `next` — it can be changed on the button too.
- Green: the media plays on air. Blue: it waits in the Preview. Black: not playing. `—`: empty cell.
- The name of the media is written on the button and follows Rio (media replaced or renamed).
- The column is a column of the deck shown in Rio. Layer 1 is the lowest layer of the deck in Rio, layer 2 the next one up… (shown as `#n` in the layer properties); renaming a layer does not change its number.

**Deck › Column** works the same way, with one variable, `column`.

A button placed with an older version of this module (before 1.1.0, or Media / Column buttons placed during its tests) has no Preset variables: delete it and drop the preset again.

Since 1.1.0 the fixed-choice fields (Mode, When, Command, Direction, Page, What) no longer take an expression. When updating to 1.2.0, an expression saved there in 1.0.0 is replaced by a fixed choice: the choice itself when the expression was just one (for example `'on'`), otherwise the default — check those buttons if you had used expressions.

### The Monitor button

**Monitors › Monitor (monitor × layer × column)**: to watch a camera (or any cell of the deck) on a monitor of Rio's control room without putting it in the Preview. Drop it on a button, then set **`monitor`**, **`layer`** and **`column`** under Preset variables (or Local variables for a copy), as for the Media button.

- On press, the monitor shows what the cell holds: its live input, or its media in a loop, without sound. Nothing goes to the Preview or on air.
- Violet: the monitor watches this cell. Black: it watches something else. The name of the media is written on the button.
- Monitor 1 is the first monitor created in Rio (**Options › Monitors**), monitor 2 the second… The number is shown on each monitor (“Monitor 2”).

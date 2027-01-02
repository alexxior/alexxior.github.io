# Demo website of SpectralGong

Open [index.html](index.html) in a browser. It works from the disk: no server, no network, no build step.

| Page | Shows | Computed by |
|---|---|---|
| `room.html` | sizes, surfaces, places; pressure and level | the browser (`js/room.js`) |
| `room-modes.html` | every mode of that room in three dimensions | the browser (`js/room.js`) |
| `room-calibration.html` | three sweeps to size and walls | a finished run of the program; the curves by the browser |
| `modes.html` | modes of a tam-tam, a blow in slow motion, sound | modes from the program, added up by the browser |
| `calibrate.html` | a recording to the gong's shape | a finished run of the program |

What is simpler than in the program: the room is a plain box with small losses at its surfaces (first order in the admittance) and the gong is one point; the tam-tam's sound has 572 of 3304 peaks and no stretching of the metal. All recordings were computed; no real room or gong has been measured.

Sound on phones: a browser plays only from inside a tap, so every page asks for the loudspeaker first and computes afterwards (`audio` in `js/ui.js`); on an iPhone it also sounds with the ring switch on silent. A phone's loudspeaker gives almost nothing below 200 Hz, the page then says so. All browsers on an iPhone are Safari inside; Chrome and Edge on Android share one engine.

`data/` and `sound/` hold results of the program; what is published is the owner's decision.

Make the data again: `design/site_data.cpp`, `design/site_pack.py` (gong), `design/site_room.py` (room). Checks: `checks/site_test.py` (physics), `checks/site_hand.py` (every control), `checks/site_phone.py` (sound under a finger, with the rules of an iPhone laid over Edge), `checks/phone.html` (all pages at the width of a phone), `checks/site_shot.py` (one picture).

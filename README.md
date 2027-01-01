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

Not published. `data/` and `sound/` hold results of the program, so publishing is the owner's decision.

Make the data again: `design/site_data.cpp`, `design/site_pack.py` (gong), `design/site_room.py` (room). Checks: `checks/site_test.py` (physics), `checks/site_hand.py` (every control), `checks/phone.html` (all pages at the width of a phone), `checks/site_shot.py` (one picture).

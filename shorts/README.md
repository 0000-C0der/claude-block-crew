# Too High shorts

Makes the 3D "You're so high, you go to ..." Shorts. Free tools only, no paid service.

## Made so far (never repeat a place or a joke)
store, gym, drive, plane (airport), dentist, sofa (furniture store), zoo. Add each new one here.

## Make an episode
1. `bash setup.sh` once per machine.
2. `lines.json`: add `"<ep>"`, 15 to 19 short lines `[voice, text]`, 26 to 31 s in total. First line: `You're so [b] high, you ...` (`[b]` is the bleep). Voices: N narrator, M Milo (the high guy), B deep guy, G British man, E woman, A old lady, K robot, S speaker box, Z tiny squeaky, W young worker.
   Every episode needs its own place, its own chain of events that gets weirder, two or three hard punchlines and a twist at the end. Dry, slightly dark, understandable without sound. Adults only as high characters; no drugs shown or praised, no slurs, no sex, no real people or brands, nothing about self-harm.
3. `mix.py`: add `<ep>` to `BOOM` (line numbers of the punchlines) and `GAP` (extra seconds of silence after a line). `bash make.sh <ep> voice`.
4. `i.html`: new sets and props (`mk(g=>{...})`, colourful low-poly, filled background) before `const hemi=`; add every new set to `sets`, prop to `props`, person to `ppl`. Then the shot list `<ep>:[...]` in `X`: one array of 1 to 3 cuts for each line, each `(t,l,m)=>{on(set);put(person,x,y,z,turn,pose,t,{m,...});C(camera xyz, target xyz)}`. `m` is the mouth of the speaker. Copy the style of `plane`, `dentist` and `sofa`. Captions sit at 75% of the height: keep faces and gags above them.
5. `bash make.sh <ep> stills`, look at `sheet_<ep>.jpg`, fix what is cropped, hidden, empty, dark or intersecting. Then `bash make.sh <ep> full` and look at `check_<ep>.jpg`.

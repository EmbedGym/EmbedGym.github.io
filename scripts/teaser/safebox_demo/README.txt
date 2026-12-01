Safebox demo firmware (Arduino Mega 2560), matching sbs_safebox.mp4
=====================================================================

Files
  code.ino       sketch source (libraries: Keypad 3.1.1, LiquidCrystal 1.0.7)
  code.ino.elf   built for arduino:avr:mega, with DWARF debug info (-g)
  code.ino.hex   flashable image
Rebuild: arduino-cli needs the folder name to match the .ino, so copy code.ino
into a folder named code/ and run
  arduino-cli compile -b arduino:avr:mega code --output-dir <this folder> \
    --build-property "compiler.c.extra_flags=-g" --build-property "compiler.cpp.extra_flags=-g"

Pin map (read from the wiring diagram in the video)
  4x4 membrane keypad, connector left to right:
    R1 -> D22   R2 -> D24   R3 -> D26   R4 -> D28
    C1 -> D30   C2 -> D32   C3 -> D34   C4 -> D36
  Key layout: 1 2 3 A / 4 5 6 B / 7 8 9 C / * 0 # D
  LCD1602 (4-bit, parallel):
    RS -> D13   E -> D12   D4 -> D4   D5 -> D5   D6 -> D6   D7 -> D7
    VSS -> GND, VDD -> 5V
  Relay module IN -> D3 (active HIGH; the relay switches the 12 V lock)

LCD strings (16x2)
  Row 1: "Password: " followed by the keys typed so far, e.g. "Password: 12"
  Row 2, after the 4th key only:
    "Opened"          when the 4 keys are 1234 (relay energized)
    "Wrong Password"  otherwise (relay off)
  At power-up row 1 is "Password: " and row 2 is blank.
  The result stays until the next key press, which clears the screen, turns
  the relay off and starts a new 4-key entry.

Key sequence in the video (approximate times, 12.3 s clip at 23.976 fps)
  Round 1: 1 (already shown at 0.0 s), 2 (~1.3 s), 3 (~1.8 s), 4 (~2.5 s)
           -> "Password: 1234" / "Opened", relay on
  Round 2: 1 (~4.8 s), 1 (~5.3 s), 1 (~5.5 s), 1 (~6.0 s)
           -> "Password: 1111" / "Wrong Password", relay off
  Round 3: 1 (~9.0 s), 2 (~9.5 s), 3 (~9.8 s), 4 (~10.5 s)
           -> "Password: 1234" / "Opened", relay on (held to the end)
  Full order: 1 2 3 4  1 1 1 1  1 2 3 4

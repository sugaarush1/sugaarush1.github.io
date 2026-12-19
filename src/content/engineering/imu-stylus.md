---
title: "A 10 mm Bluetooth stylus PCB that writes on any surface"
date: 2026-12-18
description: "A pen-sized board with an accelerometer, a BLE radio and a chip antenna on 10 × 15 mm of two-layer FR-4, so handwriting on a desk or notebook can reach a laptop. Hardware done, firmware in progress."
image: /images/imu-stylus/01_assembled_board.jpg
imageAlt: "One of the five assembled 10 × 15 mm stylus boards from JLCPCB, sitting on a wooden desk"
tags: [PCB Design, KiCad, Embedded, Bluetooth LE, RF]
links: []
draft: false
---

*Work in progress: the boards are built and assembled. Firmware comes next.*

An Apple Pencil only works on the tablet screen tracking it. Camera smart pens write on paper, but only on paper printed with a special dot pattern. I wanted a pen that works on a plain desk or notebook, so I designed one that measures its own motion and sends it to a laptop over Bluetooth Low Energy (BLE).

I did the hardware solo: part selection, schematic, a two-layer layout with a 2.45 GHz radio path, and four fabrication plans before a manufacturer built it.

## Requirements

| Requirement | Target | Why |
| --- | --- | --- |
| Board width | 10 mm or less | Fits inside a pen barrel |
| Wireless | BLE at a couple of meters | Laptops and tablets already have it |
| Power | Coin cell, 10 mm or less | Same barrel as the board |
| Motion sensing | 3-axis acceleration at 100 Hz or more | Captures handwriting strokes |
| Battery life | Several months | Replace the battery a few times a year at most |
| Layers | Two | What the campus lab could make |

<p><img src="/images/imu-stylus/05_barrel_concept.png" alt="3D concept of the board and coin cell inside a clear pen-sized barrel" width="347" height="680" style="display:block;width:150px;height:auto;margin-inline:auto"></p>

<p class="caption">Early 3D concept: the board and coin cell inside a pen-sized barrel. The barrel set the 10 mm width limit.</p>

## Architecture

A 3 V CR1025 coin cell powers a Renesas DA14531, a BLE SoC with a built-in buck converter. A Bosch BMA530 accelerometer (1.2 × 0.8 mm) talks to it over I²C and raises an interrupt line when new samples are ready, so the processor can sleep between reads. A 32 MHz crystal clocks the radio, and a 50 Ω trace feeds a ceramic chip antenna. A 2-pin header connects the battery, and a 4-pin header breaks out UART for programming.

![System block diagram](/images/imu-stylus/02_block_diagram.png)

<p class="caption">System block diagram.</p>

I picked the DA14531 and BMA530 as two of the smallest parts in their categories. A printed antenna at 2.45 GHz would need about 30 mm of copper, twice the board's length, so I used a 3.2 × 1.6 mm chip antenna. I also dropped the optional 32 kHz crystal and let the chip's internal RCX oscillator handle sleep timing, which saved board area. Parts come to $9.43 per board, battery included.

![KiCad schematic](/images/imu-stylus/03_schematic.png)

<p class="caption">Schematic in KiCad. The DA14531 runs its converter in buck mode through L1 (2.2 µH) into VBAT_LOW.</p>

## Layout

The board measures 10 × 15 mm. The top layer holds every component and most traces. The bottom layer is a near-solid ground pour, which gives signals a short return path and sets the impedance of the antenna feed. Parts follow the signal path: antenna and keep-out at the top, the DA14531 in the middle with the crystal beside its clock pins, the accelerometer next to the processor to keep I²C short, and the battery header at the bottom.

![Top and bottom copper layers](/images/imu-stylus/04_layers.png)

<p class="caption">Top copper (left) and bottom ground layer (right). The hatched region at the top is the antenna keep-out on both layers.</p>

**Fitting a 50 Ω RF trace.** A microstrip's impedance depends on its width and its height above ground. On a standard 1.6 mm board, 50 Ω needs a trace close to 3 mm wide, nearly a third of this board. I used a 0.44 mm board instead, which brought the feed trace down to 0.67 mm.

**Routing a 0.4 mm-pitch sensor.** The BMA530 has six solder balls 0.4 mm apart under a 1.2 × 0.8 mm body, the tightest spot on the board. Packing it, a 24-pad QFN and an antenna keep-out into 150 mm² produced a long list of DRC violations against JLCPCB's rules (0.2 mm track and clearance, 0.3 mm drill, 0.25 mm hole clearance). I cleared them one at a time by moving parts and rerouting.

## Four fabrication plans

| Plan | Approach | What stopped it |
| --- | --- | --- |
| 1 | Four-layer board in the campus lab | The lab only makes two layers |
| 2 | Two-layer board in the campus lab | My clearances and holes fell below the lab's minimums |
| 3 | OSH Park boards, DigiKey parts, hand assembly | The 0.4 mm-pitch sensor and 0603 parts were too small to hand-solder |
| 4 | JLCPCB fabrication and assembly | Five assembled boards delivered |

Moving from four layers to two removed the inner ground and power planes. That pushed the RF feed, crystal and data lines onto the outer layers and caused most of the DRC violations above. I ordered X-ray inspection with the JLCPCB build, since nobody can see the solder joints under the processor and sensor from above. The order came to $42 per board, and one-time setup, stencil and fixture fees made up 59% of the assembly charges.

## Power budget

A 10 mAh cell lasting three months needs an average draw of 4.6 µA or less. Datasheet currents say the current board can't hit that:

| State, held continuously | Current | Cell life |
| --- | --- | --- |
| DA14531 transmitting | 3.5 mA | 2.9 hours |
| BMA530 high-performance mode | 125 µA | 3.3 days |
| BMA530 low-power, 100 Hz | 18 µA | 23 days |
| Both chips in lowest-power state | 5.0 µA | 83 days |

The accelerometer accounts for 4.75 µA of that idle floor because it stays wired to the battery. Firmware can't fix that. Revision 2 will power the sensor from a GPIO or a load switch so the firmware can cut it off, bringing idle draw toward the DA14531's 270 nA hibernation current.

## Status

| Requirement | Status |
| --- | --- |
| Board 10 mm wide or less | Met: 10 × 15 mm |
| Two-layer and manufacturable | Met: JLCPCB built five boards |
| 3-axis sensing at 100 Hz or more | Met by part choice: BMA530 samples up to 6.4 kHz |
| BLE at a couple of meters | Pending firmware |
| Months of battery life | Not met: needs switchable sensor power |

## Next steps

I'm waiting on a USB-to-UART adapter to program the boards through the 4-pin header. The bring-up plan checks for shorts, powers the board from a current-limited supply, confirms BLE advertising and the sensor's chip ID, then measures range at 1, 2 and 3 m and real sleep current. The firmware in C will batch several samples into each BLE packet to cut radio time. On the laptop side, software will remove the calibrated offset and gravity and integrate to strokes, resetting position each time the pen sits still.

Double integration is the hard part. A 1 mg accelerometer bias turns into 4.9 mm of position error after one second and about 0.49 m after ten. Revision 2 will add a gyroscope or a tip switch so the firmware knows when the pen touches the surface.

## What I'd do differently

- **Lock fabrication limits before layout.** I picked a manufacturer after finishing the design, which cost me a four-to-two-layer redesign and two manufacturer changes.
- **Order programming hardware with the boards.** Bring-up stalled on a missing adapter. Revision 2 also gets labeled test points on the power rails and UART.
- **Leave room to tune the antenna.** Pads for a matching network, fitted with a 0 Ω resistor by default, would let me retune if range tests show a mismatch.

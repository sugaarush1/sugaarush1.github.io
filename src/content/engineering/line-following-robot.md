---
title: "Building a PID line-following robot from scratch"
date: 2026-11-10
description: "A two-wheel robot that tracks a taped course at 1.2 m/s using an IR sensor array and a hand-tuned PID loop. Placeholder post — replace with your own project."
image: /images/placeholders/line-following-robot.svg
imageAlt: "Placeholder cover image"
tags: [Robotics, Controls, Arduino]
links:
  - label: Source code
    url: https://github.com/
draft: true
---

*This is placeholder text. Replace it with the real story of your project.*

## The goal

Start with one or two sentences on what you set out to build and why. What problem were you solving, or what did you want to learn?

## How it works

Describe the system at a high level. For a robot like this one:

- **Sensing:** an 8-channel IR reflectance array reads the line position.
- **Control:** a PID loop converts position error into a steering correction.
- **Actuation:** two DC gear motors driven by an H-bridge.

> A pull quote works well for the single most interesting insight from the build.

## Results

| Metric | First version | Final |
| --- | --- | --- |
| Lap time | 14.2 s | 6.8 s |
| Top speed | 0.5 m/s | 1.2 m/s |
| Off-track events | 4 | 0 |

## What I learned

End with what you'd do differently and what you're taking into the next project.

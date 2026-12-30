# The Salt Mirror

> She walks a mirror of salt water while the sky turns.

Web page: https://odinkral.github.io/playroom/salt/

A woman walks on a mirror of salt water while the sky turns or the Milky Way goes over.

## How to drive it

Address: `https://odinkral.github.io/playroom/salt/#milkyway` starts on the Milky Way, `#math` opens the equations, `#milkyway-math` does both.
Keys: `m` shows or hides the equations; Tab moves between controls, arrows move a slider.

| Control | Kind | Limits or choices | Starts at |
|---|---|---|---|
| Milky Way | button |  |  |
| Stand still | button |  |  |
| Show the math | button |  |  |
| Sound off | button |  |  |
| speed | slider | 0.5 to 1.8, step 0.05 | 1 |
| wildness | slider | 0 to 1, step 0.02 | 0.25 |

## The model

The page shows these equations under "Show the math".

### The turning sky

- `θ(t) = θ₀ + Ω t   about the pole`
- `trail = ∫ star(θ(t)) dt over the exposure`
- `ω² = g k + (σ/ρ) k³`

Every star keeps its distance from the pole and only turns. The streak is where it has been while the shutter stayed open. Each footfall sends out a ring that travels as fast as a real ripple of that size.

### The galaxy goes over

- `latitude b = arcsin( d · n )`
- `brightness ≈ e^(−b² / width²) × clouds × dust`
- `ω² = g k + (σ/ρ) k³`

Our galaxy is a flat disc and we live inside it, so we see it edge on, as a strip right round the sky. The dark rift down the middle is dust in front of the stars. The strip, its clouds and its stars are invented here, not a map; the sky is sped up so you can watch it go over.

## What is simplified

The sky is sped up so you can watch it move. The galaxy strip, its clouds and its stars are invented, not a star map.
The floor, ripples, reflections and galaxy are computed (WebGL); she and the horizon are pictures made with an
open-licence image model (FLUX.2 klein 4B, Apache-2.0).

## What runs where

Everything runs in the browser, sound included (it is off until you turn it on); nothing is sent or stored. With the
system's reduced-motion setting she starts standing still.

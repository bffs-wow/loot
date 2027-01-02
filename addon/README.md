# LootRollPR

Small WoW addon: shows the current CLM PR (EP/GP) for players who roll in a Gargul roll-off.

Reads live values from CLM (`CLM.MODULES.RaidManager/ProfileManager`, active raid roster), so it shows the same PR as the CLM standings decision table. Hooks Gargul's public event API (`Gargul.Events`, `GL.ROLLOFF_ROLL_ACCEPTED`, `GL.ROLLOFF_STOPPED`). Requires Gargul + CLM loaded, and an active CLM raid containing the roller.

## Install

Copy `LootRollPR/` to `World of Warcraft/_anniversary_/Interface/AddOns/` (or the Forever client's `Interface/AddOns/`). Enable the addon.

## Usage

- Each accepted roll prints locally: `Name rolled 87 — PR 72.4 (EP 350 / GP 150)`; OS rolls tagged `(OS)`.
- Roll-off stop prints a summary: highest roll per player, sorted **MS before OS always**, then **PR desc**, then **roll desc**.
- Raid/party announcements are ON by default. On roll-off start, addon users with announcements on exchange `LootRollPR` addon messages on the RAID/PARTY channel and elect one announcer per roll-off (alphabetically lowest name key); everyone else stays silent to avoid duplicates.
- `/lrp` — toggle raid/party announcements on/off (OFF = local chat only).
- `/lrp summary` — reprint the last roll-off summary.
- `/lrp status` — diagnostics: Gargul/CLM detected, hooks registered, your live PR/EP/GP from the active CLM raid.

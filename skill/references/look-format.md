# The DeskPet look format

Written for DeskPet 0.14.0.

## Contents
Fields · Shapes · Parts · The default cat · Motion · Checklist · Example

## Fields

```json
{
  "name": "Penguin",
  "palette": { "fur": "#2b3346" },
  "parts": { "head": { "replace": false, "shapes": [] } },
  "hide": [],
  "scale": 1,
  "motion": { "gait": "waddle" }
}
```

Everything is optional. Other top-level fields are ignored.

- **name**: up to 40 characters.
- **palette**: hex colours for `fur` (main body), `furHi` (cheeks, muzzle, paws), `chest` (chest patch), `pink` (inner ears and phone), `nose`, `mouth`, `eye`, `pupil`. Changing `fur` and `furHi` recolours the whole pet.
- **hide**: parts to remove, such as `["leg"]`.
- **scale**: 0.6 to 1.15.

## Shapes

`{ "kind": "ellipsoid", "center": [x, y, z], "radii": [rx, ry, rz], "color": "#2fae9c" }`

- `kind` is `ellipsoid` or `box`. Radii are half-sizes.
- +y is up, +z is the way the pet faces, +x is the pet's left. Units are voxels, measured from the part's own origin.
- `color` is `fur`, `furHi`, `chest`, `pink`, `nose`, `mouth` or a hex colour. `eye` and `pupil` are palette only.
- Later shapes cover earlier ones. `"carve": true` cuts voxels away instead of adding them.
- Limits: 48 shapes in a part, 160 in total, 40 custom colours, centres from -16 to 16, radii from 0.25 to 14.
- The whole pet is about 21 voxels tall and 12 wide, so one voxel is a visible block. Use a few chunky shapes. Ellipsoids thinner than 0.9 are thickened to 0.9, so use a box for thin things (down to 0.5).

## Parts

Ears, arms and legs are drawn once and used for both sides, so never add a second copy. Eyes, nose and mouth are placed by the app: recolour them, but they cannot move.

| Part | Where it is |
|---|---|
| `torso` | Origin = the hips' centre; spans y -0.9 (bottom of the hips) to 6.3 (shoulders), x ±2.3, z ±2. The ground is y = -5.4. |
| `head` | Origin = the neck; the skull spans y 0.2 to 6.2, x ±3.5, z -2.8 to 3.2 (the face is on +z). Eyes, nose and mouth are drawn separately on the front of the face. |
| `ear` | One ear (it is used for both sides), origin at its base, pointing up to y 4. Ears sit at x ±2.1, y 4.9 on the head. |
| `upperArm` | One arm (used for both sides), origin = the shoulder, hanging down to y -2.9. |
| `foreArm` | One forearm and paw, origin = the elbow, hanging down to y -3. |
| `leg` | One leg (used for both), origin = the hip joint, hanging down to y -5.4; the foot points to +z. |
| `tailSegment` | One of 8 tail segments, each 1.5 long along +z (the direction the tail points away from the body); the same shapes are repeated along the tail. |
| `tailTip` | An extra piece at the very end of the tail (empty by default): +z points away from the body. Good for fins, tufts, flames. |
| `phone` | The little pink phone in the right paw (origin = its centre); replace it to give the pet a different prop. |

## The default cat

Your shapes are added to these unless you set `"replace": true`. Each entry is kind, centre, radii, colour.

- **torso**: ellipsoid [0,1,-0.1] [2.3,1.9,2] fur; ellipsoid [0,3.4,0] [2,2.8,1.8] fur; ellipsoid [0,5.3,0] [2.2,1,1.5] fur
- **head**: ellipsoid [0,0.3,0] [1.4,1.2,1.3] fur; ellipsoid [0,3.2,0.2] [3.5,3,3] fur; ellipsoid [2.3,2.1,1.2] [1.4,1.2,1.4] fur; ellipsoid [-2.3,2.1,1.2] [1.4,1.2,1.4] fur; ellipsoid [0,1.9,2.5] [1.5,1,1.1] furHi
- **ear**: box [0,0.5,0] [2,0.5,1] fur; box [0,1.5,0] [1.5,0.5,0.9] fur; box [0,2.5,0] [1,0.5,0.7] fur; box [0,3.5,0] [0.5,0.5,0.5] fur
- **upperArm**: ellipsoid [0,-1.2,0] [1,1.7,1] fur
- **foreArm**: ellipsoid [0,-1.1,0] [0.9,1.5,0.9] fur; box [0,-2.4,0.2] [0.9,0.6,0.9] furHi
- **leg**: ellipsoid [0,-1.5,0.2] [1.3,2,1.5] fur; ellipsoid [0,-3.6,0] [0.9,1.7,0.9] fur; box [0,-4.9,0.7] [0.9,0.5,1.5] furHi
- **phone**: box [0,0,0] [0.9,1.4,0.3] pink

## Motion

| Setting | Range | Effect |
|---|---|---|
| `gait` | `walk`, `hop`, `glide`, `float`, `waddle` | Steps; both feet together (rabbit, bird); no steps (mermaid, snake); drifting (ghost, fairy); side-to-side roll (penguin) |
| `tempo` | 0.5 to 2 | Speed of idle and talking motion |
| `bounce` | 0 to 3 | Up and down while moving |
| `tailSway` | 0 to 3 | Tail swish |
| `armSwing` | 0 to 2.5 | Arm swing |
| `sway` | 0 to 3 | Body roll; 0 is none |
| `hover` | 0 to 4 | Lift off the ground, in voxels |

1 is normal, except `sway` and `hover`, where 0 is. For a movement-only request, change nothing else.

## Checklist

Fix anything that fails before applying the look.

1. **Silhouette.** With all colours removed, would it still read as the subject?
2. **From the front.** With legs hidden, does the lower body read as a tail or a sheet, and not as two legs? Taper a fish tail below the hips and end it in a flat fluke, wider than the tail and at least 4 voxels across.
3. **Signature feature.** Is the thing people recognise first (hat, wings, horns, shell) present and big enough to see?
4. **Attached.** Does every shape touch the body? Compare its centre and radii with the part's default shapes.
5. **Mirrored.** On the head and torso, does each side shape have a twin at -x, unless asymmetry is wanted?
6. **Clear face.** The face is on the head's +z side, up to about z 3.2. Do hats and hair stay above or behind the eyes?
7. **Motion** suits the subject.
8. **Still a DeskPet.** Keep the cat ears and tail unless the subject has none.

## Example

DeskPet's own mermaid, with a gliding motion added:

```json
{
  "name": "Mermaid",
  "palette": {"fur":"#69cdbf","furHi":"#a4e8dc","chest":"#fff0e0","pink":"#f6a5c1","nose":"#f08aa6","mouth":"#d04f7a","eye":"#3b78e0","pupil":"#0a1230"},
  "hide": ["leg"],
  "motion": {"gait":"glide","tailSway":1.5},
  "parts": {
    "torso": { "shapes": [
      {"kind":"ellipsoid","center":[0,-1,-0.1],"radii":[2.3,2.3,1.9],"color":"#2fae9c"},
      {"kind":"ellipsoid","center":[0,-3,-0.2],"radii":[1.9,1.9,1.6],"color":"#2fae9c"},
      {"kind":"ellipsoid","center":[0,-4.6,-0.3],"radii":[1.3,1.3,1.2],"color":"#2a9d8f"},
      {"kind":"ellipsoid","center":[1.9,-5,-0.4],"radii":[1.7,0.8,0.5],"color":"#8ff0d6"},
      {"kind":"ellipsoid","center":[-1.9,-5,-0.4],"radii":[1.7,0.8,0.5],"color":"#8ff0d6"},
      {"kind":"ellipsoid","center":[1,4.3,1.3],"radii":[1,0.9,0.7],"color":"#f58ab4"},
      {"kind":"ellipsoid","center":[-1,4.3,1.3],"radii":[1,0.9,0.7],"color":"#f58ab4"}
    ] },
    "head": { "shapes": [
      {"kind":"ellipsoid","center":[0,3,-1.9],"radii":[3.5,3.6,1.5],"color":"#e8588f"},
      {"kind":"ellipsoid","center":[0,6,1],"radii":[3.2,0.9,2],"color":"#e8588f"},
      {"kind":"ellipsoid","center":[2.9,2,-0.6],"radii":[0.9,3.4,1.2],"color":"#e8588f"},
      {"kind":"ellipsoid","center":[-2.9,2,-0.6],"radii":[0.9,3.4,1.2],"color":"#e8588f"},
      {"kind":"ellipsoid","center":[0.6,6.9,0.2],"radii":[0.9,0.7,0.9],"color":"#fff0e0"}
    ] }
  }
}
```

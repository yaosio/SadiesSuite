# Reveal upper floors without changing the structure (0.9.11)

Ground-anchor priority remains when a room lies directly at the center, including a short hidden house. When the camera pans to a high floor whose projected screen center lies elsewhere than the ground footprint, the projected room-center distance can choose that upper room. The old hysteresis remains, and the floor choice is based on camera geometry, not visible-wall clickability.

For a vertically stacked building, a small contextual floor selector appears only during the cutaway. Up/down selects the actual furnished/unfurnished floor and centers the view vertically, retaining close zoom. There is no separate navigation panel or persisted change; zoom out restores the full exterior. Single-story houses keep the existing simpler UI. The next interior step is semantic continuous object placement into those actual rooms, independent from view navigation.

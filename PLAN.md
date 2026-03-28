# UI/UX Fixes Plan

## Overview

Fix 8 bugs/issues in GameScreen and GameSettingsScreen related to notes display, selection behavior, button styling, and settings UI.

---

## 1. Notes in cells are being cut off at the bottom

**File:** `src/ui/components/KenKenBoard.tsx`

**Problem:** The `notesContainer` has `height: "45%"` with `textAlignVertical: "center"`, but Android's default font padding causes text clipping.

**Fix:**

- Add `includeFontPadding: false` to `noteValue` style (already present but verify it's applied)
- Increase `notesContainer` height from `"45%"` to `"50%"` to give more vertical space
- Adjust `noteSize` calculation to be slightly smaller for better fit

---

## 2. Tapping background should deselect cells

**File:** `src/ui/components/KenKenBoard.tsx`

**Problem:** No touch handler on the board background to deselect.

**Fix:**

- Wrap the board grid in a `Pressable` with `onPress={() => onSelectCell(-1, -1)}` or pass a dedicated `onDeselect` callback
- Update `GameScreen.tsx` to handle deselection (set `selectedCell` to `null` when receiving invalid coordinates or add explicit `onDeselectCell` prop)

---

## 3. In edit/note/strike mode, highlight only the cell (not row/column)

**File:** `src/ui/components/KenKenBoard.tsx`

**Problem:** `inSelectedAxis` always highlights row and column regardless of mode.

**Fix:**

- Add `isNoteMode` and `isStrikeMode` props to `KenKenBoard`
- Modify `getBackgroundColor` logic: when `isNoteMode || isStrikeMode`, skip row/column highlighting (set `inSelectedAxis` to `false`)
- Pass these props from `GameScreen.tsx`

---

## 4. Long press on numpad selector should auto-enter edit mode

**File:** `src/ui/screens/GameScreen.tsx`

**Problem:** Long press on numpad numbers only toggles `activeNumpadValue`, doesn't enter note mode.

**Fix:**

- In the numpad `onLongPress` handler, also call `setNoteMode(true)` when selecting a value
- This allows quick note entry: long-press "5" → enters note mode with 5 active

---

## 5. Edit mode should show dotted line border around selected cells in accent color

**File:** `src/ui/components/KenKenBoard.tsx`

**Problem:** Selected cells get a solid border, no visual distinction for note/strike mode.

**Fix:**

- Add `borderStyle: "dotted"` (or `"dashed"`) when `isSelected && (isNoteMode || isStrikeMode)`
- Pass `isNoteMode` and `isStrikeMode` to `KenKenCell`
- Update the border styles conditionally in the `Pressable` style array

---

## 6. Multiple cell selection should work in note/strike mode but not regular mode

**Files:**

- `src/ui/screens/GameScreen.tsx`
- `src/ui/components/KenKenBoard.tsx`

**Problem:** Only single-cell selection exists currently.

**Fix:**

- Change `selectedCell: SelectedCell | null` to `selectedCells: SelectedCell[]` in GameScreen state
- Update selection logic in `GameScreen.tsx`:
  - Regular mode: `selectedCells = [newCell]` (single selection)
  - Note/strike mode: toggle cell in selection array (add if not present, remove if present)
- Pass `selectedCells` array to `KenKenBoard` instead of `selectedCell`
- Update `KenKenBoard` and `KenKenCell`:
  - Change prop type from `selectedCell` to `selectedCells`
  - `isSelected = selectedCells.some(c => c.row === row && c.col === col)`
- Update `applyValue` in GameScreen to apply to all selected cells:
  ```ts
  selectedCells.forEach((cell) => {
    if (isStrikeMode) toggleCellStruckNote(cell.row, cell.col, value);
    else if (isNoteMode) toggleCellNote(cell.row, cell.col, value);
    else setCellValue(cell.row, cell.col, value);
  });
  ```

---

## 7. Game settings: Change on/off toggles to checkboxes

**File:** `src/ui/screens/GameSettingsScreen.tsx`

**Problem:** Using `AppChip` components for On/Off is not checkbox-style.

**Fix:**

- Create `AppCheckbox` component in `AppPrimitives.tsx`:
  - Shows `[ ]` or `[✓]` style box
  - Accepts `checked: boolean` and `onToggle: () => void`
  - Optional label prop
- Replace `AppChip` pairs with single `AppCheckbox` per setting
- Update labels: "Auto-note behavior" → "Auto-note", etc.

---

## 8. Button text (undo, hint, note, strike) is cut off at the bottom

**File:** `src/ui/components/AppPrimitives.tsx`

**Problem:** `buttonLabel` has no `lineHeight`, causing text clipping in some cases.

**Fix:**

- Add `lineHeight: 18` (or appropriate value based on fontSize 15) to `buttonLabel` style
- Alternatively, increase `paddingVertical` from `14` to `16`
- Add `includeFontPadding: false` for Android

---

## Implementation Order

1. **Fix 8 (button text)** - Quick win, improves all buttons
2. **Fix 7 (checkboxes)** - Independent UI component change
3. **Fix 1 (notes clipping)** - Quick adjustment to existing styles
4. **Fix 2 (deselect on background tap)** - Add Pressable wrapper
5. **Fix 4 (long-press numpad enters note mode)** - Simple handler update
6. **Fix 3 (note mode cell-only highlight)** - Pass props, modify highlight logic
7. **Fix 5 (dotted border in edit mode)** - Build on fix 3's props
8. **Fix 6 (multi-select)** - Optional/largest scope

---

## Files to Modify

| File                                    | Changes                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `src/ui/components/AppPrimitives.tsx`   | Add `AppCheckbox`, fix button label lineHeight                           |
| `src/ui/components/KenKenBoard.tsx`     | Add mode props, fix notes container, add deselect handler, dotted border |
| `src/ui/screens/GameScreen.tsx`         | Pass mode props, handle deselect, update numpad long-press               |
| `src/ui/screens/GameSettingsScreen.tsx` | Replace chips with checkboxes                                            |

---

## Testing

After changes:

1. Run `npx expo start` to verify app loads
2. Test each fix on both iOS and Android if possible
3. Verify no TypeScript errors with `npx tsc --noEmit`

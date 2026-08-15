from pathlib import Path
path = Path('src/components/Board/Board.component.ts')
lines = path.read_text(encoding="utf-8").splitlines()
for idx, line in enumerate(lines):
    if line.startswith('      if (groupId === CASTLE_GROUP_ID) {'):
        start = idx
        break
else:
    raise SystemExit('start not found')
end = start
while end < len(lines) and not lines[end].startswith('      }'):
    end += 1
if end == len(lines):
    raise SystemExit('end not found')
# include closing brace line at end index
end += 1
replacement = [
    '      if (groupId === CASTLE_GROUP_ID) {',
    '        const spanX = groupData.max_x - groupData.min_x + 1;',
    '        const spanY = groupData.max_y - groupData.min_y + 1;',
    '        const left = groupData.min_x * TILE_SIZE;',
    '        const top = groupData.min_y * TILE_SIZE;',
    '        const width = spanX * TILE_SIZE;',
    '        const height = spanY * TILE_SIZE;',
    '        const hitbox = document.createElement("div");',
    '        hitbox.className = "board__hitbox";',
    '        hitbox.style.left = `${left}px`;',
    '        hitbox.style.top = `${top}px`;',
    '        hitbox.style.width = `${width}px`;',
    '        hitbox.style.height = `${height}px`;',
    '        container.appendChild(hitbox);',
    '        this.hitboxOverlay = hitbox;',
    '      }'
]
lines[start:end] = replacement
path.write_text('\n'.join(lines) + '\n', encoding="utf-8")

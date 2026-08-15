from pathlib import Path

path = Path('src/components/Board/Board.component.ts')
text = path.read_text(encoding='utf-8')
marker = '    groups.forEach((groupData, groupId) => {\n'
start = text.index(marker)
end = text.index('    });\n', start) + len('    });\n')
new_block = (
    '    groups.forEach((groupData, groupId) => {\n'
    '      const firstEmoji = groupData.tiles[0].emoji;\n'
    '      if (firstEmoji) {\n'
    '        const groupDiv = document.createElement("div");\n'
    '        groupDiv.textContent = firstEmoji;\n'
    '        const width = (groupData.max_x - groupData.min_x + 1) * TILE_SIZE;\n'
    '        const height = (groupData.max_y - groupData.min_y + 1) * TILE_SIZE;\n'
    '        const left = groupData.min_x * TILE_SIZE;\n'
    '        const top = groupData.min_y * TILE_SIZE;\n'
    '        groupDiv.style.position = "absolute";\n'
    '        groupDiv.style.left = `${left}px`;\n'
    '        groupDiv.style.top = `${top}px`;\n'
    '        groupDiv.style.width = `${width}px`;\n'
    '        groupDiv.style.height = `${height}px`;\n'
    '        groupDiv.style.display = "flex";\n'
    '        groupDiv.style.alignItems = "center";\n'
    '        groupDiv.style.justifyContent = "center";\n'
    '        groupDiv.style.fontSize = `${Math.min(width, height) * 0.6}px`;\n'
    '        groupDiv.style.pointerEvents = "none";\n'
    '        container.appendChild(groupDiv);\n'
    '      }\n'
    '      if (groupId === CASTLE_GROUP_ID) {\n'
    '        const spanX = groupData.max_x - groupData.min_x + 1;\n'
    '        const spanY = groupData.max_y - groupData.min_y + 1;\n'
    '        const widthTiles = max(1, spanX - 1);\n'
    '        const heightTiles = max(1, spanY - 1);\n'
    '        const offsetTilesX = (spanX - widthTiles) / 2;\n'
    '        const offsetTilesY = (spanY - heightTiles) / 2;\n'
    '        const left = (groupData.min_x + offsetTilesX) * TILE_SIZE;\n'
    '        const top = (groupData.min_y + offsetTilesY) * TILE_SIZE;\n'
    '        const width = widthTiles * TILE_SIZE;\n'
    '        const height = heightTiles * TILE_SIZE;\n'
    '        const hitbox = document.createElement("div");\n'
    '        hitbox.className = "board__hitbox";\n'
    '        hitbox.style.left = `${left}px`;\n'
    '        hitbox.style.top = `${top}px`;\n'
    '        hitbox.style.width = `${width}px`;\n'
    '        hitbox.style.height = `${height}px`;\n'
    '        container.appendChild(hitbox);\n'
    '        this.hitboxOverlay = hitbox;\n'
    '      }\n'
    '    });\n'
)
updated = text[:start] + new_block + text[end:]
path.write_text(updated, encoding='utf-8')

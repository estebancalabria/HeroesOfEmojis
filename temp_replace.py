from pathlib import Path
path = Path('src/components/Board/Board.component.ts')
text = path.read_text(encoding="utf-8")
old = "        const spanX = groupData.max_x - groupData.min_x + 1;\r\n        const spanY = groupData.max_y - groupData.min_y + 1;\r\n        const widthTiles = Math.max(1, spanX - 1);\r\n        const heightTiles = Math.max(1, spanY - 1);\r\n        const offsetTilesX = spanX > widthTiles ? Math.floor((spanX - widthTiles) / 2) : 0;\r\n        const offsetTilesY = spanY > heightTiles ? Math.floor((spanY - heightTiles) / 2) : 0;\r\n        const left = (groupData.min_x + offsetTilesX) * TILE_SIZE;\r\n        const top = (groupData.min_y + offsetTilesY) * TILE_SIZE;\r\n        const width = widthTiles * TILE_SIZE;\r\n        const height = heightTiles * TILE_SIZE;\r\n"
new = "        const spanX = groupData.max_x - groupData.min_x + 1;\r\n        const spanY = groupData.max_y - groupData.min_y + 1;\r\n        const widthTiles = spanX;\r\n        const heightTiles = spanY;\r\n        const left = groupData.min_x * TILE_SIZE;\r\n        const top = groupData.min_y * TILE_SIZE;\r\n        const width = widthTiles * TILE_SIZE;\r\n        const height = heightTiles * TILE_SIZE;\r\n"
if old not in text:
    raise SystemExit('snippet not found')
path.write_text(text.replace(old, new), encoding="utf-8")

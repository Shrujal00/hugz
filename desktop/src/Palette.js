.pragma library

var bg = "#000000"
var glassBg = "#c7000000"
var glassSide = "#a3060607"
var surface = "#0d0d0f"
var surface2 = "#161619"
var surface3 = "#1f1f23"
var line = "#26262c"
var fg = "#f6f5f8"
var muted = "#9b9aa5"
var faint = "#66656f"
var ink = "#0a0a0a"

var coral = "#ff5e57"
var sun = "#ffc53d"
var mint = "#2ee6a6"
var sky = "#3da9ff"
var grape = "#9b7bff"
var pink = "#ff6fcf"
var orange = "#ff8a3d"

var hug = { coral: coral, sun: sun, mint: mint, sky: sky, grape: grape, pink: pink, orange: orange }
var colorNames = ["coral", "sun", "mint", "sky", "grape", "pink", "orange"]
var shapes = ["circle", "squircle", "arch", "pill", "egg", "tilt"]

var paths = {
    circle: "M12,52 a38,38 0 1,0 76,0 a38,38 0 1,0 -76,0",
    squircle: "M41,15 h18 a28,28 0 0 1 28,28 v18 a28,28 0 0 1 -28,28 h-18 a28,28 0 0 1 -28,-28 v-18 a28,28 0 0 1 28,-28 z",
    arch: "M14,90 V54 a36,36 0 0 1 72,0 v36 z",
    pill: "M35,26 h30 a29,29 0 0 1 0,58 h-30 a29,29 0 0 1 0,-58 z",
    egg: "M50,12 c21,0 38,17 38,40 c0,23 -17,38 -38,38 S12,75 12,52 c0,-23 17,-40 38,-40 z",
    tilt: "M35,17 h30 a20,20 0 0 1 20,20 v30 a20,20 0 0 1 -20,20 h-30 a20,20 0 0 1 -20,-20 v-30 a20,20 0 0 1 20,-20 z",
    logo: "M10,50 a40,40 0 1,0 80,0 a40,40 0 1,0 -80,0"
}

var display = "Bricolage Grotesque"
var body = "Figtree"
var mono = "JetBrains Mono"

function hugColor(name) {
    return hug[name] || mint
}

function pick(list) {
    return list[Math.floor(Math.random() * list.length)]
}

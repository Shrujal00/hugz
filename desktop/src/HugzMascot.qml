import QtQuick
import QtQuick.Shapes
import "Palette.js" as P

Item {
    id: root

    property string hugColor: "mint"
    property string shape: "circle"
    property bool logo: false
    property bool alive: true
    property string mood: "idle"
    property real size: 32
    property bool animateChanges: true

    property string shownShape: shape
    property color fill: logo ? P.fg : P.hugColor(hugColor)
    Behavior on fill { enabled: root.animateChanges; ColorAnimation { duration: 320; easing.type: Easing.OutCubic } }

    onShapeChanged: {
        if (!animateChanges || shownShape === shape) { shownShape = shape; return }
        morph.restart()
    }

    width: size
    height: size

    property real eyeX: 0
    property real eyeY: 0
    property real blink: 1
    property real glanceX: 0
    property real glanceY: 0

    Item {
        id: body
        width: 100
        height: 100
        scale: root.size / 100
        transformOrigin: Item.TopLeft
        transform: [
            Scale { id: squash; origin.x: 50; origin.y: 92; xScale: 1; yScale: 1 },
            Rotation { id: wobble; origin.x: 50; origin.y: 92; angle: 0 }
        ]

        Shape {
            anchors.fill: parent
            preferredRendererType: Shape.CurveRenderer
            transform: Rotation {
                origin.x: 50
                origin.y: 52
                angle: !root.logo && root.shownShape === "tilt" ? -9 : 0
            }
            ShapePath {
                strokeWidth: 0
                strokeColor: "transparent"
                fillColor: root.fill
                PathSvg { path: root.logo ? P.paths.logo : (P.paths[root.shownShape] || P.paths.circle) }
            }
        }

        Item {
            id: eyes
            anchors.fill: parent
            transform: [
                Scale {
                    origin.x: 50
                    origin.y: root.logo ? 48 : 46
                    yScale: root.mood === "shut" ? 0.12 : root.mood === "happy" ? 0.42 : 1
                    Behavior on yScale { NumberAnimation { duration: 260; easing.type: Easing.OutBack } }
                },
                Translate {
                    y: root.mood === "happy" ? -4 : 0
                    Behavior on y { NumberAnimation { duration: 260 } }
                }
            ]

            Repeater {
                model: 2
                Rectangle {
                    x: (root.logo ? (index === 0 ? 31 : 60) : (index === 0 ? 35.5 : 56)) + root.eyeX
                    y: (root.logo ? 40 : 38) + root.eyeY + 8 * (1 - root.blink)
                    width: 9
                    height: 16 * root.blink
                    radius: 4.5
                    color: P.ink
                    antialiasing: true
                }
            }
        }
    }

    Timer {
        running: root.alive && root.visible
        repeat: true
        interval: 2200 + Math.random() * 4200
        onTriggered: {
            interval = Math.random() < 0.2 ? 180 : 2200 + Math.random() * 4200
            blinkAnim.restart()
        }
    }

    SequentialAnimation {
        id: morph
        ParallelAnimation {
            NumberAnimation { target: squash; property: "xScale"; to: 1.16; duration: 120; easing.type: Easing.OutQuad }
            NumberAnimation { target: squash; property: "yScale"; to: 0.74; duration: 120; easing.type: Easing.OutQuad }
            NumberAnimation { target: root; property: "blink"; to: 0.15; duration: 100 }
        }
        ScriptAction { script: root.shownShape = root.shape }
        ParallelAnimation {
            NumberAnimation { target: squash; property: "xScale"; to: 1; duration: 620; easing.type: Easing.OutElastic; easing.amplitude: 1.1; easing.period: 0.45 }
            NumberAnimation { target: squash; property: "yScale"; to: 1; duration: 620; easing.type: Easing.OutElastic; easing.amplitude: 1.2; easing.period: 0.4 }
            NumberAnimation { target: root; property: "blink"; to: 1; duration: 180; easing.type: Easing.OutQuad }
            SequentialAnimation {
                NumberAnimation { target: wobble; property: "angle"; to: -7; duration: 110; easing.type: Easing.OutQuad }
                NumberAnimation { target: wobble; property: "angle"; to: 5; duration: 140; easing.type: Easing.InOutQuad }
                NumberAnimation { target: wobble; property: "angle"; to: 0; duration: 260; easing.type: Easing.OutBack }
            }
        }
    }

    SequentialAnimation {
        id: blinkAnim
        NumberAnimation { target: root; property: "blink"; to: 0.08; duration: 80; easing.type: Easing.InQuad }
        NumberAnimation { target: root; property: "blink"; to: 1; duration: 90; easing.type: Easing.OutQuad }
    }

    Timer {
        running: root.alive && root.visible
        repeat: true
        interval: 1100 + Math.random() * 1400
        onTriggered: {
            root.glanceX = (Math.random() - 0.5) * 10
            root.glanceY = (Math.random() - 0.5) * 5
        }
    }

    FrameAnimation {
        running: root.alive && root.visible
        onTriggered: {
            const win = root.Window.window
            let tx = root.glanceX
            let ty = root.glanceY
            if (win && win.pointerActive) {
                const c = root.mapToItem(null, root.width / 2, root.height * 0.45)
                const dx = win.pointerX - c.x
                const dy = win.pointerY - c.y
                const dist = Math.sqrt(dx * dx + dy * dy) || 1
                const reach = Math.min(1, dist / Math.max(140, root.width * 2))
                tx = dx / dist * 7 * reach
                ty = dy / dist * 5.6 * reach
            }
            const k = 1 - Math.pow(0.1, frameTime / 0.16)
            root.eyeX += (tx - root.eyeX) * k
            root.eyeY += (ty - root.eyeY) * k
        }
    }
}

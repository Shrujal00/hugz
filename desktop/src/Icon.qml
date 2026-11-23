import QtQuick
import QtQuick.Shapes
import "Icons.js" as I
import "Palette.js" as P

Item {
    id: root

    property string name: "plus"
    property color color: P.fg
    property real size: 18
    property real stroke: 2

    width: size
    height: size

    Shape {
        width: 24
        height: 24
        scale: root.size / 24
        transformOrigin: Item.TopLeft
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: root.color
            strokeWidth: root.stroke
            fillColor: "transparent"
            capStyle: ShapePath.RoundCap
            joinStyle: ShapePath.RoundJoin
            PathSvg { path: I.paths[root.name] || "" }
        }
    }
}

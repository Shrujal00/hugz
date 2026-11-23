import QtQuick
import "Palette.js" as P

Column {
    id: root

    property var agent: null
    signal pick(string text)

    width: Math.min(560, parent ? parent.width - 64 : 560)
    spacing: 0

    HugzMascot {
        logo: !root.agent
        hugColor: root.agent ? root.agent.color : "mint"
        shape: root.agent ? root.agent.shape : "circle"
        size: 84
        anchors.horizontalCenter: parent.horizontalCenter
        id: emptyFace
        property real bob: 0
        transform: Translate { y: emptyFace.bob }
        SequentialAnimation on bob {
            loops: Animation.Infinite
            NumberAnimation { to: -8; duration: 1500; easing.type: Easing.InOutSine }
            NumberAnimation { to: 0; duration: 1500; easing.type: Easing.InOutSine }
        }
    }
    Item { width: 1; height: 22 }
    Text {
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.WordWrap
        text: !root.agent ? qsTr("What should Hugz take care of for you?") : root.agent.job ? qsTr("Ask %1 anything").arg(root.agent.name) : qsTr("Hi, I'm %1!").arg(root.agent.name)
        color: P.fg; font.family: P.display; font.pixelSize: 30; font.weight: Font.ExtraBold; font.letterSpacing: -0.6
    }
    Item { width: 1; height: 10 }
    Text {
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.WordWrap
        text: !root.agent ? qsTr("Describe a job and I'll ask what I need, then set up a Hugz that does it.") : root.agent.job ? root.agent.job : qsTr("Tell me what I should take care of, and I'll remember it as my job.")
        maximumLineCount: 3
        elide: Text.ElideRight
        color: P.muted; font.family: P.body; font.pixelSize: 15
    }
    Item { width: 1; height: 22 }
    Column {
    spacing: 8
    Repeater {
        model: root.agent ? [] : [qsTr("Every Monday, put last week's receipts from my inbox into an expenses sheet"),
                                   qsTr("Watch three laptops I like and tell me when one drops under $900"),
                                   qsTr("Draft polite replies to emails from my landlord and ask me before sending")]
        Rectangle {
            width: root.width
            height: starter.implicitHeight + 26
            radius: 18
            color: hover.hovered ? P.surface2 : P.surface
            border.color: P.line
            Behavior on color { ColorAnimation { duration: 120 } }
            Text { id: starter; x: 18; y: 13; width: parent.width - 36; wrapMode: Text.WordWrap; text: modelData; color: P.fg; font.family: P.body; font.pixelSize: 14 }
            HoverHandler { id: hover; cursorShape: Qt.PointingHandCursor }
            TapHandler { onTapped: root.pick(modelData) }
        }
    }
    }
}

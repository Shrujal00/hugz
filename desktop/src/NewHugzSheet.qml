import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Sheet {
    id: sheet
    sheetWidth: 520
    initialFocus: nameField

    property var agent: null
    property string hugColor: "mint"
    property string shape: "circle"
    property bool busy: false
    property string error: ""
    property int bounce: 0
    readonly property bool editing: agent !== null
    signal saved(var agent, bool isNew)

    readonly property var names: ["Leena", "Ravi", "Momo", "Pip", "Juno", "Kiki", "Bo", "Nova", "Taro", "Zuzu", "Mira", "Otto"]

    function openFor(a) {
        agent = a
        nameField.text = a ? a.name : ""
        hugColor = a ? a.color : P.pick(P.colorNames)
        shape = a ? a.shape : P.pick(P.shapes)
        error = ""
        busy = false
        open()
        nameField.forceActiveFocus()
    }
    function choose(c, s) {
        if (c && c !== hugColor) {
            hugColor = c
            if (!s) hop.restart()
        }
        if (s) shape = s
        bounce++
    }
    function surprise() {
        nameField.text = P.pick(names.filter(n => n !== nameField.text))
        choose(P.pick(P.colorNames.filter(c => c !== hugColor)), P.pick(P.shapes.filter(s => s !== shape)))
    }
    function submit() {
        const name = nameField.text.trim()
        if (!name) { error = qsTr("Give your Hugz a name."); nameField.forceActiveFocus(); return }
        busy = true
        error = ""
        const body = { name: name, color: hugColor, shape: shape }
        api.call(editing ? "PATCH" : "POST", editing ? "/api/agents/" + agent.id : "/api/agents", body, (status, data) => {
            busy = false
            if (status < 200 || status >= 300) { error = (data && data.error) || qsTr("Couldn't save your Hugz. Try again."); return }
            sheet.saved(data.agent, !editing)
            sheet.close()
        })
    }

    Item {
        width: parent.width
        height: top.implicitHeight + 32

        Rectangle {
            id: glowLayer
            anchors.fill: parent
            radius: 30
            property color glow: Qt.alpha(P.hugColor(sheet.hugColor), 0.2)
            Behavior on glow { ColorAnimation { duration: 380; easing.type: Easing.OutCubic } }
            gradient: Gradient {
                GradientStop { position: 0; color: glowLayer.glow }
                GradientStop { position: 1; color: "transparent" }
            }
        }
        CloseButton { anchors.right: parent.right; anchors.top: parent.top; anchors.margins: 16; onClicked: sheet.close() }

        Column {
            id: top
            width: parent.width
            y: 30
            spacing: 0
            Text { anchors.horizontalCenter: parent.horizontalCenter; text: sheet.editing ? qsTr("Edit Hugz") : qsTr("New Hugz"); font.family: P.mono; font.pixelSize: 11; font.letterSpacing: 1; font.capitalization: Font.AllUppercase; color: P.faint }
            Item { width: 1; height: 16 }
            HugzMascot {
                id: preview
                anchors.horizontalCenter: parent.horizontalCenter
                hugColor: sheet.hugColor
                shape: sheet.shape
                size: 132
                transform: Translate { id: hopShift; y: 0 }
                ParallelAnimation {
                    id: hop
                    SequentialAnimation {
                        NumberAnimation { target: hopShift; property: "y"; to: -14; duration: 140; easing.type: Easing.OutQuad }
                        NumberAnimation { target: hopShift; property: "y"; to: 0; duration: 420; easing.type: Easing.OutBounce }
                    }
                    NumberAnimation { target: halo; property: "opacity"; from: 0.7; to: 0; duration: 600; easing.type: Easing.OutCubic }
                    NumberAnimation { target: halo; property: "scale"; from: 0.6; to: 1.25; duration: 600; easing.type: Easing.OutCubic }
                }
                Rectangle {
                    id: halo
                    anchors.centerIn: parent
                    width: parent.width * 1.5; height: width; radius: width / 2
                    z: -1
                    color: "transparent"
                    border.width: 3
                    border.color: preview.fill
                    opacity: 0
                    scale: 0.6
                }
            }
            Item { width: 1; height: 14 }
            TextField {
                id: nameField
                width: Math.min(340, parent.width - 48)
                anchors.horizontalCenter: parent.horizontalCenter
                horizontalAlignment: TextInput.AlignHCenter
                maximumLength: 24
                color: P.fg
                Text {
                    anchors.fill: parent
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                    text: qsTr("Name your Hugz")
                    font: nameField.font
                    color: Qt.alpha(P.faint, 0.8)
                    visible: nameField.text.length === 0 && nameField.preeditText.length === 0
                }
                font.family: P.display; font.pixelSize: 34; font.weight: Font.ExtraBold
                background: null
                onAccepted: sheet.submit()
            }
            AbstractButton {
                id: surpriseButton
                anchors.horizontalCenter: parent.horizontalCenter
                implicitHeight: 32
                hoverEnabled: true
                onClicked: { sheet.surprise(); diceSpin.restart() }
                background: Rectangle { radius: 16; color: surpriseButton.hovered ? P.surface3 : "transparent"; implicitWidth: surpriseRow.implicitWidth + 24 }
                contentItem: Item {
                    implicitWidth: surpriseRow.implicitWidth + 24
                    Row {
                        id: surpriseRow
                        anchors.centerIn: parent
                        spacing: 7
                        Icon {
                            id: dice
                            name: "dice"; size: 15
                            color: surpriseButton.hovered ? P.fg : P.muted
                            anchors.verticalCenter: parent.verticalCenter
                            RotationAnimator { id: diceSpin; target: dice; from: 0; to: 360; duration: 520; easing.type: Easing.OutBack }
                        }
                        Text { text: qsTr("Surprise me"); color: surpriseButton.hovered ? P.fg : P.muted; font.family: P.body; font.pixelSize: 13; font.weight: Font.Medium; anchors.verticalCenter: parent.verticalCenter }
                    }
                }
            }
        }
    }

    Column {
        x: 28
        width: parent.width - 56
        spacing: 10
        topPadding: 6
        bottomPadding: 28

        Text { text: qsTr("Shape"); font.family: P.mono; font.pixelSize: 11; font.letterSpacing: 1; font.capitalization: Font.AllUppercase; color: P.faint }
        Row {
            spacing: 8
            Repeater {
                model: P.shapes
                Rectangle {
                    id: tile
                    readonly property bool picked: sheet.shape === modelData
                    width: (sheet.width - 56 - 40) / 6
                    height: width
                    radius: 16
                    color: picked ? P.surface3 : tileHover.hovered ? P.surface2 : Qt.alpha(P.surface2, 0.6)
                    border.color: picked ? Qt.alpha(P.fg, 0.7) : P.line
                    border.width: picked ? 1.5 : 1
                    scale: tileTap.pressed ? 0.92 : picked ? 1.04 : 1
                    Behavior on color { ColorAnimation { duration: 180 } }
                    Behavior on border.color { ColorAnimation { duration: 180 } }
                    Behavior on scale { NumberAnimation { duration: 260; easing.type: Easing.OutBack } }
                    HugzMascot { anchors.centerIn: parent; hugColor: sheet.hugColor; shape: modelData; size: tile.picked ? 38 : 34; alive: false; Behavior on size { NumberAnimation { duration: 220; easing.type: Easing.OutBack } } }
                    HoverHandler { id: tileHover; cursorShape: Qt.PointingHandCursor }
                    TapHandler { id: tileTap; onTapped: sheet.choose(null, modelData) }
                }
            }
        }
        Item { width: 1; height: 6 }
        Text { text: qsTr("Colour"); font.family: P.mono; font.pixelSize: 11; font.letterSpacing: 1; font.capitalization: Font.AllUppercase; color: P.faint }
        Row {
            spacing: 10
            Repeater {
                model: P.colorNames
                Item {
                    readonly property bool picked: sheet.hugColor === modelData
                    width: 40; height: 40
                    Rectangle {
                        anchors.centerIn: parent
                        width: 50; height: 50; radius: 25
                        color: "transparent"
                        border.width: 2
                        border.color: P.fg
                        opacity: parent.picked ? 1 : 0
                        scale: parent.picked ? 1 : 0.7
                        Behavior on opacity { NumberAnimation { duration: 200 } }
                        Behavior on scale { NumberAnimation { duration: 320; easing.type: Easing.OutBack } }
                    }
                    Rectangle {
                        anchors.centerIn: parent
                        width: 40; height: 40; radius: 20
                        color: P.hugColor(modelData)
                        scale: swatchTap.pressed ? 0.88 : swatchHover.hovered ? 1.1 : parent.picked ? 0.9 : 1
                        Behavior on scale { NumberAnimation { duration: 220; easing.type: Easing.OutBack } }
                        Text {
                            anchors.centerIn: parent
                            text: "✓"; color: P.ink; font.pixelSize: 16; font.bold: true
                            scale: parent.parent.picked ? 1 : 0
                            Behavior on scale { NumberAnimation { duration: 260; easing.type: Easing.OutBack; easing.overshoot: 2.5 } }
                        }
                    }
                    HoverHandler { id: swatchHover; cursorShape: Qt.PointingHandCursor }
                    TapHandler { id: swatchTap; onTapped: sheet.choose(modelData, null) }
                }
            }
        }
        Text { width: parent.width; wrapMode: Text.WordWrap; text: sheet.error; color: P.coral; font.family: P.body; font.pixelSize: 13; visible: text.length > 0; topPadding: 6 }
        Item { width: 1; height: 6 }
        PillButton {
            width: parent.width
            height: 52
            loading: sheet.busy
            enabled: !sheet.busy
            text: sheet.editing ? qsTr("Save changes") : qsTr("Create %1").arg(nameField.text.trim() || "Hugz")
            onClicked: sheet.submit()
        }
        Text { visible: !sheet.editing; anchors.horizontalCenter: parent.horizontalCenter; text: qsTr("Next, tell your new Hugz its job in the chat."); color: P.muted; font.family: P.body; font.pixelSize: 13 }
    }
}

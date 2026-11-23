import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Sheet {
    id: sheet
    sheetWidth: 520
    initialFocus: nameField

    property var agents: []
    property var group: null
    property var members: []
    property bool busy: false
    property string error: ""
    readonly property bool editing: group !== null
    signal saved(var group, bool isNew)
    signal newHugzRequested()

    function openFor(g) {
        group = g
        nameField.text = g ? g.name : ""
        members = g ? g.memberIds.slice() : []
        error = ""
        busy = false
        open()
        nameField.forceActiveFocus()
    }
    function toggle(id) {
        const i = members.indexOf(id)
        const next = members.slice()
        if (i >= 0) next.splice(i, 1)
        else if (next.length < 6) next.push(id)
        members = next
    }
    function submit() {
        if (!nameField.text.trim()) { error = qsTr("Give the group a name."); return }
        if (members.length === 0) { error = qsTr("Pick at least one Hugz."); return }
        busy = true
        error = ""
        api.call(editing ? "PATCH" : "POST", editing ? "/api/groups/" + group.id : "/api/groups", { name: nameField.text.trim(), memberIds: members }, (status, data) => {
            busy = false
            if (status < 200 || status >= 300) { error = (data && data.error) || qsTr("Couldn't save the group. Try again."); return }
            sheet.saved(data.group, !editing)
            sheet.close()
        })
    }

    Column {
        x: 28
        width: parent.width - 56
        topPadding: 28
        bottomPadding: 28
        spacing: 10

        Item {
            width: parent.width; height: 20
            Text { text: sheet.editing ? qsTr("Edit group") : qsTr("New group"); font.family: P.mono; font.pixelSize: 11; font.letterSpacing: 1; font.capitalization: Font.AllUppercase; color: P.faint }
            CloseButton { anchors.right: parent.right; anchors.rightMargin: -12; y: -12; onClicked: sheet.close() }
        }
        Row {
            height: 64
            spacing: -12
            Rectangle { visible: sheet.members.length === 0; width: 56; height: 56; radius: 28; color: "transparent"; border.color: P.line; Text { anchors.centerIn: parent; text: "#"; color: P.faint; font.pixelSize: 22 } }
            Repeater {
                model: sheet.agents.filter(a => sheet.members.indexOf(a.id) >= 0)
                Rectangle { width: 60; height: 60; radius: 30; color: P.surface; HugzMascot { anchors.centerIn: parent; hugColor: modelData.color; shape: modelData.shape; size: 52 } }
            }
        }
        TextField {
            id: nameField
            width: parent.width
            maximumLength: 40
            placeholderText: qsTr("Group name, like Trip planning")
            placeholderTextColor: Qt.alpha(P.faint, 0.8)
            color: P.fg
            font.family: P.display; font.pixelSize: 28; font.weight: Font.ExtraBold
            background: null
            leftPadding: 0
        }
        Text { width: parent.width; wrapMode: Text.WordWrap; text: qsTr("Tag Hugz with @name in the chat. They can tag each other to hand off work."); color: P.muted; font.family: P.body; font.pixelSize: 14 }
        Text { topPadding: 8; text: qsTr("Members · %1/6").arg(sheet.members.length); font.family: P.mono; font.pixelSize: 11; font.letterSpacing: 1; font.capitalization: Font.AllUppercase; color: P.faint }

        Repeater {
            model: sheet.agents
            Rectangle {
                readonly property bool on: sheet.members.indexOf(modelData.id) >= 0
                width: parent.width; height: 56; radius: 16
                color: on ? P.surface3 : Qt.alpha(P.surface2, 0.5)
                border.color: on ? Qt.alpha(P.fg, 0.4) : P.line
                HugzMascot { x: 12; anchors.verticalCenter: parent.verticalCenter; hugColor: modelData.color; shape: modelData.shape; size: 36; alive: false }
                Column {
                    x: 60; width: parent.width - 110; anchors.verticalCenter: parent.verticalCenter
                    Text { text: modelData.name; color: P.fg; font.family: P.body; font.pixelSize: 15; font.weight: Font.DemiBold }
                    Text { text: modelData.job || qsTr("No job yet"); color: P.muted; font.family: P.body; font.pixelSize: 12; elide: Text.ElideRight; width: parent.width }
                }
                Rectangle {
                    anchors.right: parent.right; anchors.rightMargin: 14; anchors.verticalCenter: parent.verticalCenter
                    width: 24; height: 24; radius: 12
                    color: parent.on ? P.mint : "transparent"
                    border.color: parent.on ? P.mint : P.line
                    Text { anchors.centerIn: parent; text: "✓"; color: P.ink; font.pixelSize: 13; font.bold: true; visible: parent.parent.on }
                }
                HoverHandler { cursorShape: Qt.PointingHandCursor }
                TapHandler { onTapped: sheet.toggle(modelData.id) }
            }
        }
        PillButton { visible: sheet.agents.length === 0; tone: "soft"; width: parent.width; text: qsTr("You don't have any Hugz yet. Create one first →"); onClicked: sheet.newHugzRequested() }
        Text { width: parent.width; wrapMode: Text.WordWrap; text: sheet.error; color: P.coral; font.family: P.body; font.pixelSize: 13; visible: text.length > 0 }
        Item { width: 1; height: 4 }
        PillButton { width: parent.width; height: 52; loading: sheet.busy; enabled: !sheet.busy; text: sheet.editing ? qsTr("Save group") : qsTr("Create group"); onClicked: sheet.submit() }
    }
}

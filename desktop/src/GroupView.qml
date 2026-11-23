import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Rectangle {
    id: view
    color: glass ? P.glassBg : P.bg

    property var group: null
    property var agents: []
    property bool busy: false
    property string error: ""
    property int streamId: -1
    property var answered: ({})
    readonly property var members: group ? agents.filter(a => group.memberIds.indexOf(a.id) >= 0) : []

    signal editRequested()
    signal deleted()

    ListModel { id: entries }

    function author(id) { return agents.find(a => a.id === id) || null }
    function load() {
        entries.clear()
        if (!group) return
        api.call("GET", "/api/groups/" + group.id, null, (status, data) => {
            if (status !== 200) return
            for (const e of data.entries || []) entries.append({ eid: e.id, author: e.author, text: e.text, tools: JSON.stringify(e.tools || []) })
            list.positionViewAtEnd()
        })
    }
    onGroupChanged: load()
    Component.onCompleted: load()

    function indexOf(id) {
        for (let i = entries.count - 1; i >= 0; i--) if (entries.get(i).eid === id) return i
        return -1
    }
    function updateTools(id, fn) {
        const i = indexOf(id)
        if (i < 0) return
        const tools = JSON.parse(entries.get(i).tools)
        fn(tools)
        entries.setProperty(i, "tools", JSON.stringify(tools))
    }

    function send(text) {
        if (busy || !text.trim()) return
        composer.text = ""
        error = ""
        busy = true
        entries.append({ eid: "local" + Date.now(), author: "user", text: text, tools: "[]" })
        list.positionViewAtEnd()
        streamId = api.stream("/api/groups/" + group.id + "/send", { text: text }, ev => {
            if (ev.type === "turn-start") entries.append({ eid: ev.id, author: ev.author, text: "", tools: "[]" })
            else if (ev.type === "text-delta") { const i = indexOf(ev.id); if (i >= 0) entries.setProperty(i, "text", entries.get(i).text + ev.delta) }
            else if (ev.type === "tool-call") updateTools(ev.id, t => t.push({ id: ev.toolCallId, name: ev.name, input: ev.input, state: "running" }))
            else if (ev.type === "tool-result") updateTools(ev.id, t => { const x = t.find(y => y.id === ev.toolCallId); if (x) { x.output = ev.output; x.state = ev.state } })
            else if (ev.type === "error") view.error = ev.message
            list.positionViewAtEnd()
        }, err => {
            busy = false
            streamId = -1
            if (err) view.error = err
        })
    }

    function answer(tool, approved) {
        const next = Object.assign({}, answered)
        next[tool.id] = true
        answered = next
        api.call("POST", "/api/approvals", { chatId: "group:" + group.id, approved: approved, tool: tool.name }, () => {})
    }

    function highlight(text, dark) {
        let out = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")
        const names = members.map(m => m.name).concat(["all"]).sort((a, b) => b.length - a.length)
        for (const name of names) {
            const m = members.find(x => x.name === name)
            const color = dark ? P.ink : (m ? P.hugColor(m.color) : P.fg)
            const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            out = out.replace(new RegExp("@" + escaped + "(?![\\w])", "gi"), match => "<b><font color='" + color + "'>" + match + "</font></b>")
        }
        return out
    }

    Item {
        id: header
        width: parent.width; height: 72
        Rectangle { anchors.bottom: parent.bottom; width: parent.width; height: 1; color: P.line }
        Row {
            x: 28; spacing: 12
            anchors.verticalCenter: parent.verticalCenter
            Row {
                spacing: -10
                anchors.verticalCenter: parent.verticalCenter
                Repeater { model: view.members.slice(0, 4); HugzMascot { hugColor: modelData.color; shape: modelData.shape; size: 32 } }
            }
            Column {
                anchors.verticalCenter: parent.verticalCenter
                Text { text: view.group ? "# " + view.group.name : ""; color: P.fg; font.family: P.display; font.pixelSize: 18; font.weight: Font.Bold }
                Text { text: view.members.map(m => "@" + m.name).join("  "); color: P.muted; font.family: P.body; font.pixelSize: 13 }
            }
        }
        Row {
            anchors.right: parent.right; anchors.rightMargin: 20
            anchors.verticalCenter: parent.verticalCenter
            spacing: 4
            IconButton { visible: !groupConfirm.visible; iconName: "edit"; tip: qsTr("Edit group"); onClicked: view.editRequested() }
            IconButton { visible: !groupConfirm.visible; iconName: "trash"; hoverColor: P.coral; tip: qsTr("Delete group"); onClicked: { groupConfirm.visible = true; groupConfirmTimer.restart() } }
            Row {
                id: groupConfirm
                visible: false
                spacing: 6
                PillButton { tone: "danger"; implicitHeight: 34; leftPadding: 14; rightPadding: 14; font.pixelSize: 13; text: qsTr("Delete group"); onClicked: api.call("DELETE", "/api/groups/" + view.group.id, null, () => view.deleted()) }
                PillButton { tone: "soft"; implicitHeight: 34; leftPadding: 14; rightPadding: 14; font.pixelSize: 13; text: qsTr("Keep"); onClicked: groupConfirm.visible = false }
                Timer { id: groupConfirmTimer; interval: 5000; onTriggered: groupConfirm.visible = false }
            }
        }
    }

    ListView {
        id: list
        anchors.top: header.bottom
        anchors.bottom: composerBox.top
        width: parent.width
        clip: true
        spacing: 16
        topMargin: 24
        bottomMargin: 24
        model: entries
        ScrollBar.vertical: ScrollBar {}

        delegate: Item {
            id: row
            required property string author
            required property string text
            required property string tools
            readonly property var who: view.author(author)
            readonly property var toolList: JSON.parse(tools)
            readonly property real maxWidth: Math.min(760, list.width - 64)
            width: list.width
            height: author === "user" ? userBubble.height : turn.implicitHeight

            Rectangle {
                id: userBubble
                visible: row.author === "user"
                x: (list.width - row.maxWidth) / 2 + row.maxWidth - width
                width: Math.min(row.maxWidth * 0.8, userText.implicitWidth + 32)
                height: userText.implicitHeight + 22
                radius: 22
                color: "#f2f2f3"
                Text { id: userText; x: 16; y: 11; width: Math.min(row.maxWidth * 0.8 - 32, implicitWidth); wrapMode: Text.WordWrap; textFormat: Text.StyledText; text: view.highlight(row.text, true); color: P.ink; font.family: P.body; font.pixelSize: 15 }
            }

            Row {
                id: turn
                visible: row.author !== "user"
                x: (list.width - row.maxWidth) / 2
                width: row.maxWidth
                spacing: 12
                HugzMascot { logo: !row.who; hugColor: row.who ? row.who.color : "mint"; shape: row.who ? row.who.shape : "circle"; size: 32 }
                Column {
                    width: parent.width - 44
                    spacing: 4
                    Text { text: row.who ? row.who.name : "Hugz"; color: row.who ? P.hugColor(row.who.color) : P.fg; font.family: P.body; font.pixelSize: 13; font.weight: Font.DemiBold }
                    Text { visible: !row.text && row.toolList.length === 0; text: qsTr("thinking…"); color: P.muted; font.family: P.body; font.pixelSize: 14 }
                    Text { visible: row.text.length > 0; width: parent.width; wrapMode: Text.WordWrap; textFormat: Text.StyledText; text: view.highlight(row.text, false); color: P.fg; font.family: P.body; font.pixelSize: 15; lineHeight: 1.2 }
                    Repeater {
                        model: row.toolList
                        ToolLine { tool: modelData; answered: !!view.answered[modelData.id]; onDecide: approved => view.answer(modelData, approved) }
                    }
                }
            }
        }

        Column {
            visible: entries.count === 0
            anchors.centerIn: parent
            width: Math.min(420, parent.width - 64)
            spacing: 12
            Row {
                spacing: -12
                anchors.horizontalCenter: parent.horizontalCenter
                Repeater { model: view.members; HugzMascot { hugColor: modelData.color; shape: modelData.shape; size: 56 } }
            }
            Text { width: parent.width; horizontalAlignment: Text.AlignHCenter; text: qsTr("Talk to the team"); color: P.fg; font.family: P.display; font.pixelSize: 26; font.weight: Font.ExtraBold }
            Text {
                width: parent.width; horizontalAlignment: Text.AlignHCenter; wrapMode: Text.WordWrap
                text: qsTr("Tag %1 to give them a task. Without a tag, Hugz picks who should help. They tag each other to hand off work.").arg(view.members.length ? "@" + view.members[0].name : qsTr("a Hugz"))
                color: P.muted; font.family: P.body; font.pixelSize: 14
            }
        }
    }

    Column {
        id: composerBox
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 20
        x: (parent.width - width) / 2
        width: Math.min(760, parent.width - 64)
        spacing: 8

        Text { visible: view.error.length > 0; width: parent.width; wrapMode: Text.WordWrap; text: view.error; color: P.coral; font.family: P.body; font.pixelSize: 14 }

        Rectangle {
            id: suggestions
            readonly property string query: {
                const t = composer.area.text.slice(0, composer.area.cursorPosition)
                const m = t.match(/(?:^|\s)@([\w-]*)$/)
                return m ? m[1].toLowerCase() : "\u0000"
            }
            readonly property var options: query === "\u0000" ? [] : view.members.filter(m => m.name.toLowerCase().indexOf(query) === 0).concat("all".indexOf(query) === 0 && view.members.length > 1 ? [{ id: "all", name: "all" }] : [])
            property int current: 0
            onOptionsChanged: current = 0
            visible: options.length > 0
            width: 280
            height: optionCol.implicitHeight + 12
            radius: 16
            color: P.surface2
            border.color: P.line
            Column {
                id: optionCol
                x: 6; y: 6; width: parent.width - 12
                Repeater {
                    model: suggestions.options
                    Rectangle {
                        width: parent.width; height: 38; radius: 10
                        color: index === suggestions.current ? P.surface3 : "transparent"
                        Row {
                            x: 10; spacing: 10; anchors.verticalCenter: parent.verticalCenter
                            HugzMascot { visible: modelData.id !== "all"; hugColor: modelData.color || "mint"; shape: modelData.shape || "circle"; size: 22; alive: false }
                            Text { text: "@" + modelData.name; color: P.fg; font.family: P.body; font.pixelSize: 14; font.weight: Font.DemiBold }
                        }
                        TapHandler { onTapped: view.insertMention(modelData.name) }
                    }
                }
            }
        }

        Composer {
            id: composer
            width: parent.width
            busy: view.busy
            placeholder: view.members.length ? qsTr("Message the group… try @%1").arg(view.members[0].name) : qsTr("Message the group…")
            onSend: text => view.send(text)
            onStop: if (view.streamId >= 0) api.abort(view.streamId)
            Component.onCompleted: area.forceActiveFocus()
            keyFilter: event => {
                if (!suggestions.visible) return false
                if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
                    suggestions.current = (suggestions.current + (event.key === Qt.Key_Down ? 1 : -1) + suggestions.options.length) % suggestions.options.length
                    return true
                }
                if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter || event.key === Qt.Key_Tab) {
                    view.insertMention(suggestions.options[suggestions.current].name)
                    return true
                }
                return false
            }
        }
    }

    function insertMention(name) {
        const area = composer.area
        const caret = area.cursorPosition
        const before = area.text.slice(0, caret).replace(/@([\w-]*)$/, "@" + name + " ")
        area.text = before + area.text.slice(caret)
        area.cursorPosition = before.length
        area.forceActiveFocus()
    }
}

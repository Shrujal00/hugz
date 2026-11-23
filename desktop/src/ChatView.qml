import QtQuick
import QtQuick.Controls.Basic
import "Palette.js" as P

Rectangle {
    id: view
    color: glass ? P.glassBg : P.bg

    property string chatId: "home"
    property var agent: null
    property var models: null
    property bool busy: false
    property string error: ""
    property int streamId: -1
    property var answered: ({})
    readonly property bool isHome: chatId === "home"
    readonly property string hugName: agent ? agent.name : "Hugz"

    signal agentsChanged()
    signal editRequested()
    signal deleted()

    ListModel { id: messages }

    function toRow(m) {
        const tools = []
        let text = ""
        for (const p of m.parts || []) {
            if (p.type === "text") text += (text && p.text ? "\n\n" : "") + p.text
            else if (p.type && p.type.indexOf("tool-") === 0) {
                const state = p.state === "output-available" ? (denied(p.output) ? "denied" : "done") : p.state === "output-denied" ? "denied" : p.state === "output-error" ? "error" : "running"
                tools.push({ id: p.toolCallId, name: p.type.slice(5), input: p.input, output: p.output, state: state === "running" ? "done" : state })
            }
        }
        return { mid: m.id, role: m.role, text: text, tools: JSON.stringify(tools) }
    }
    function denied(output) {
        return output && typeof output === "object" && (output.status === "declined" || output.handled === false)
    }
    function load() {
        messages.clear()
        error = ""
        api.call("GET", "/api/chats/" + chatId, null, (status, data) => {
            if (status !== 200) return
            for (const m of data.messages || []) if (m.role === "user" || m.role === "assistant") messages.append(toRow(m))
            list.positionViewAtEnd()
        })
    }
    onChatIdChanged: load()
    Component.onCompleted: load()

    function updateTools(index, fn) {
        const tools = JSON.parse(messages.get(index).tools)
        fn(tools)
        messages.setProperty(index, "tools", JSON.stringify(tools))
    }

    function send(text) {
        if (busy || !text.trim()) return
        composer.text = ""
        error = ""
        messages.append({ mid: "u" + Date.now(), role: "user", text: text, tools: "[]" })
        messages.append({ mid: "a" + Date.now(), role: "assistant", text: "", tools: "[]" })
        const index = messages.count - 1
        let lastWasTool = false
        busy = true
        list.positionViewAtEnd()
        streamId = api.stream("/api/agent", { chatId: chatId, text: text }, ev => {
            if (ev.type === "text-start") {
                if (lastWasTool && messages.get(index).text) messages.setProperty(index, "text", messages.get(index).text + "\n\n")
                lastWasTool = false
            } else if (ev.type === "text-delta") {
                messages.setProperty(index, "text", messages.get(index).text + ev.delta)
            } else if (ev.type === "tool-input-available") {
                lastWasTool = true
                updateTools(index, t => t.push({ id: ev.toolCallId, name: ev.toolName, input: ev.input, state: "running" }))
            } else if (ev.type === "tool-output-available") {
                updateTools(index, t => { const x = t.find(y => y.id === ev.toolCallId); if (x) { x.output = ev.output; x.state = denied(ev.output) ? "denied" : "done" } })
            } else if (ev.type === "tool-output-error") {
                updateTools(index, t => { const x = t.find(y => y.id === ev.toolCallId); if (x) x.state = "error" })
            } else if (ev.type === "error") {
                view.error = ev.errorText || qsTr("Something went wrong.")
            }
            list.positionViewAtEnd()
        }, err => {
            busy = false
            streamId = -1
            if (err) view.error = err
            const last = messages.get(index)
            if (last && !last.text && last.tools === "[]") messages.remove(index)
            if (isHome || !agent || !agent.job) view.agentsChanged()
        })
    }

    function answer(tool, approved) {
        const next = Object.assign({}, answered)
        next[tool.id] = true
        answered = next
        api.call("POST", "/api/approvals", { chatId: chatId, approved: approved, tool: tool.name }, () => {})
    }

    readonly property var pendingCall: {
        for (let i = messages.count - 1; i >= 0; i--) {
            const tools = JSON.parse(messages.get(i).tools)
            const call = tools.find(t => t.name === "callUser" && t.state === "running" && !answered[t.id])
            if (call) return call
        }
        return null
    }

    Item {
        id: header
        width: parent.width
        height: 72
        Rectangle { anchors.bottom: parent.bottom; width: parent.width; height: 1; color: P.line }

        Row {
            x: 28
            spacing: 12
            anchors.verticalCenter: parent.verticalCenter
            HugzMascot { logo: !view.agent; hugColor: view.agent ? view.agent.color : "mint"; shape: view.agent ? view.agent.shape : "circle"; size: 38; anchors.verticalCenter: parent.verticalCenter }
            Column {
                anchors.verticalCenter: parent.verticalCenter
                Text { text: view.hugName; color: P.fg; font.family: P.display; font.pixelSize: 18; font.weight: Font.Bold }
                Text {
                    text: view.agent ? (view.agent.job ? (view.agent.schedule || qsTr("Works when you ask")) : qsTr("New — tell me my job")) : qsTr("Tell me a job and I'll set up a Hugz for it")
                    color: P.muted; font.family: P.body; font.pixelSize: 13
                }
            }
            HoverHandler { cursorShape: view.agent ? Qt.PointingHandCursor : Qt.ArrowCursor }
            TapHandler { enabled: view.agent !== null; onTapped: view.editRequested() }
        }

        Row {
            anchors.right: parent.right
            anchors.rightMargin: 20
            anchors.verticalCenter: parent.verticalCenter
            spacing: 6
            visible: view.agent !== null
            ComboBox {
                id: modelPicker
                width: 220
                implicitHeight: 36
                model: [{ id: "", label: qsTr("Default model") }].concat(view.models ? view.models.models : [])
                textRole: "label"
                valueRole: "id"
                currentIndex: Math.max(0, model.findIndex(m => m.id === (view.agent && view.agent.model ? view.agent.model : "")))
                font.family: P.body; font.pixelSize: 13
                onActivated: api.call("PATCH", "/api/agents/" + view.agent.id, { model: currentValue || null }, () => view.agentsChanged())
                background: Rectangle { radius: 18; color: P.surface2; border.color: P.line }
                contentItem: Text { leftPadding: 14; text: modelPicker.displayText; color: P.fg; font: modelPicker.font; verticalAlignment: Text.AlignVCenter; elide: Text.ElideRight }
            }
            IconButton {
                visible: !confirmRow.visible
                iconName: "edit"; tip: qsTr("Edit name, shape and colour")
                onClicked: view.editRequested()
            }
            IconButton {
                visible: !confirmRow.visible
                iconName: "trash"; hoverColor: P.coral; tip: qsTr("Delete %1").arg(view.hugName)
                onClicked: { confirmRow.visible = true; confirmTimer.restart() }
            }
            Row {
                id: confirmRow
                visible: false
                spacing: 6
                PillButton { tone: "danger"; implicitHeight: 34; leftPadding: 14; rightPadding: 14; font.pixelSize: 13; text: qsTr("Delete %1").arg(view.hugName); onClicked: api.call("DELETE", "/api/agents/" + view.agent.id, null, () => view.deleted()) }
                PillButton { tone: "soft"; implicitHeight: 34; leftPadding: 14; rightPadding: 14; font.pixelSize: 13; text: qsTr("Keep"); onClicked: confirmRow.visible = false }
                Timer { id: confirmTimer; interval: 5000; onTriggered: confirmRow.visible = false }
            }
        }
    }

    ListView {
        id: list
        anchors.top: header.bottom
        anchors.bottom: composerBox.top
        width: parent.width
        clip: true
        spacing: 14
        model: messages
        topMargin: 24
        bottomMargin: 24
        boundsBehavior: Flickable.StopAtBounds
        ScrollBar.vertical: ScrollBar {}

        delegate: Item {
            id: row
            required property int index
            required property string role
            required property string text
            required property string tools
            width: list.width
            height: bubble.height
            readonly property var toolList: JSON.parse(tools)
            readonly property real maxWidth: Math.min(760, list.width - 64)

            Item {
                id: bubble
                x: row.role === "user" ? (list.width - width) / 2 + (row.maxWidth - width) / 2 : (list.width - row.maxWidth) / 2
                width: row.role === "user" ? Math.min(row.maxWidth * 0.8, userText.implicitWidth + 32) : row.maxWidth
                height: row.role === "user" ? userText.implicitHeight + 22 : assistantCol.implicitHeight

                Rectangle {
                    visible: row.role === "user"
                    anchors.fill: parent
                    radius: 22
                    color: "#f2f2f3"
                    TextEdit {
                        id: userText
                        x: 16; y: 11
                        width: parent.width - 32
                        text: row.text
                        readOnly: true
                        selectByMouse: true
                        wrapMode: TextEdit.Wrap
                        color: P.ink
                        font.family: P.body; font.pixelSize: 15
                    }
                }

                Column {
                    id: assistantCol
                    visible: row.role === "assistant"
                    width: parent.width
                    spacing: 6
                    Row {
                        spacing: 10
                        visible: !row.text && row.toolList.length === 0
                        HugzMascot { logo: !view.agent; hugColor: view.agent ? view.agent.color : "mint"; shape: view.agent ? view.agent.shape : "circle"; size: 24 }
                        Text { text: qsTr("%1 is working…").arg(view.hugName); color: P.muted; font.family: P.body; font.pixelSize: 14; anchors.verticalCenter: parent.verticalCenter }
                    }
                    Rectangle {
                        visible: row.text.length > 0
                        width: Math.min(parent.width, md.implicitWidth + 32)
                        height: md.implicitHeight + 24
                        radius: 22
                        color: P.surface2
                        TextEdit {
                            id: md
                            x: 16; y: 12
                            width: Math.min(row.maxWidth - 32, implicitWidth)
                            text: row.text
                            textFormat: TextEdit.MarkdownText
                            readOnly: true
                            selectByMouse: true
                            wrapMode: TextEdit.Wrap
                            color: P.fg
                            font.family: P.body; font.pixelSize: 15
                            onLinkActivated: link => Qt.openUrlExternally(link)
                        }
                    }
                    Repeater {
                        model: row.toolList
                        ToolLine {
                            tool: modelData
                            answered: !!view.answered[modelData.id]
                            onDecide: approved => view.answer(modelData, approved)
                        }
                    }
                }
            }
        }

        EmptyState {
            visible: messages.count === 0
            anchors.centerIn: parent
            agent: view.agent
            onPick: text => view.send(text)
        }
    }

    Column {
        id: composerBox
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 20
        x: (parent.width - width) / 2
        width: Math.min(760, parent.width - 64)
        spacing: 10
        Text {
            visible: view.error.length > 0
            width: parent.width
            wrapMode: Text.WordWrap
            text: view.error
            color: P.coral; font.family: P.body; font.pixelSize: 14
        }
        Composer {
            id: composer
            width: parent.width
            busy: view.busy
            placeholder: view.isHome ? qsTr("Describe a job for a new Hugz…") : view.agent && !view.agent.job ? qsTr("Tell %1 its job…").arg(view.hugName) : qsTr("Message %1…").arg(view.hugName)
            onSend: text => view.send(text)
            onStop: if (view.streamId >= 0) api.abort(view.streamId)
            Component.onCompleted: area.forceActiveFocus()
        }
    }

    IncomingCall {
        anchors.fill: parent
        visible: view.pendingCall !== null
        call: view.pendingCall
        agent: view.agent
        onAnswered: approved => view.answer(view.pendingCall, approved)
    }
}

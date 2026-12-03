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

    property var touched: []
    readonly property bool inFiles: busy && touched.length > 0
    signal fileWork(string id, bool active, var files)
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
        return { mid: m.id, role: m.role, text: text, tools: JSON.stringify(tools), chip: JSON.stringify(m.metadata && m.metadata.modelLabel ? m.metadata : null), run: m.metadata && m.metadata.run ? m.metadata.run : "" }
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
            for (let i = messages.count - 1; i >= 0; i--) if (messages.get(i).role === "user" && !messages.get(i).run) { lastText = messages.get(i).text; break }
            list.positionViewAtEnd()
        })
    }
    onChatIdChanged: { touched = []; load() }
    onBusyChanged: fileWork(chatId, busy && touched.length > 0, touched)
    Component.onCompleted: load()

    function updateTools(index, fn) {
        const tools = JSON.parse(messages.get(index).tools)
        fn(tools)
        messages.setProperty(index, "tools", JSON.stringify(tools))
    }

    property string lastText: ""
    property bool running: false

    function runNow() {
        if (!agent || running) return
        running = true
        error = ""
        api.call("POST", "/api/agents/" + agent.id + "/run", null, (status, data) => {
            running = false
            if (status !== 200) view.error = (data && data.error) || qsTr("Couldn't start the run.")
            load()
        })
    }

    function smarter() {
        if (busy || !lastText) return
        for (let i = messages.count - 1; i >= 0 && messages.get(i).role === "assistant"; i--) messages.remove(i)
        if (messages.count && messages.get(messages.count - 1).role === "user") messages.remove(messages.count - 1)
        send(lastText, "smart")
    }

    property bool lastWasTool: false
    property int claudeRun: -1

    function apply(index, ev) {
        if (ev.messageMetadata && ev.messageMetadata.modelLabel) messages.setProperty(index, "chip", JSON.stringify(ev.messageMetadata))
        if (ev.type === "text-start") {
            if (lastWasTool && messages.get(index).text) messages.setProperty(index, "text", messages.get(index).text + "\n\n")
            lastWasTool = false
        } else if (ev.type === "text-delta") {
            messages.setProperty(index, "text", messages.get(index).text + ev.delta)
        } else if (ev.type === "tool-input-available") {
            lastWasTool = true
            updateTools(index, t => t.push({ id: ev.toolCallId, name: ev.toolName, input: ev.input, state: "running" }))
            if (String(ev.toolName).indexOf("files") === 0) local(index, ev.toolCallId, ev.toolName, ev.input || {})
        } else if (ev.type === "tool-output-available") {
            updateTools(index, t => { const x = t.find(y => y.id === ev.toolCallId); if (x) { x.output = ev.output; x.state = denied(ev.output) ? "denied" : "done" } })
        } else if (ev.type === "tool-output-error") {
            updateTools(index, t => { const x = t.find(y => y.id === ev.toolCallId); if (x) x.state = "error" })
        } else if (ev.type === "error") {
            view.error = ev.errorText || qsTr("Something went wrong.")
        }
        list.positionViewAtEnd()
    }

    function finish(index, err) {
        busy = false
        streamId = -1
        claudeRun = -1
        if (err) view.error = err
        const last = messages.get(index)
        if (last && !last.text && last.tools === "[]") messages.remove(index)
        if (isHome || !agent || !agent.job) view.agentsChanged()
    }

    function stop() {
        if (claudeRun >= 0) claude.cancel(claudeRun)
        else if (streamId >= 0) api.abort(streamId)
    }

    function send(text, tier) {
        if (busy || !text.trim()) return
        composer.text = ""
        error = ""
        lastText = text
        messages.append({ mid: "u" + Date.now(), role: "user", text: text, tools: "[]", chip: "null", run: "" })
        messages.append({ mid: "a" + Date.now(), role: "assistant", text: "", tools: "[]", chip: "null", run: "" })
        const index = messages.count - 1
        lastWasTool = false
        busy = true
        list.positionViewAtEnd()
        if (claude.ready) return sendViaClaude(text, index)
        const body = { chatId: chatId, text: text }
        if (files.folders.length) body.folders = files.folders.map(f => files.pretty(f))
        if (tier) { body.tier = tier; body.retry = true }
        streamId = api.stream("/api/agent", body, ev => apply(index, ev), err => finish(index, err))
    }

    function claudeModel() {
        const m = agent && agent.model ? String(agent.model) : ""
        if (m.indexOf("anthropic/") !== 0) return ""
        return m.indexOf("opus") >= 0 ? "opus" : m.indexOf("haiku") >= 0 ? "haiku" : "sonnet"
    }

    function claudeOutput(content) {
        const text = Array.isArray(content) ? content.map(c => typeof c.text === "string" ? c.text : "").join("") : typeof content === "string" ? content : ""
        try { return JSON.parse(text) } catch (e) { return text }
    }

    function sendViaClaude(text, index) {
        const history = []
        for (let i = 0; i < index - 1; i++) {
            const m = messages.get(i)
            if (m.text) history.push((m.role === "user" ? "User: " : "You: ") + m.text)
        }
        const prompt = history.length ? "<conversation_so_far>\n" + history.slice(-30).join("\n\n") + "\n</conversation_so_far>\n\n" + text : text
        const model = claudeModel()
        messages.setProperty(index, "chip", JSON.stringify({ modelLabel: "Claude Code" + (model ? " · " + model : "") }))
        api.call("GET", "/api/chats/" + chatId + "/context", null, (status, data) => {
            if (status !== 200) return finish(index, (data && data.error) || qsTr("This Hugz doesn't exist anymore."))
            const blocks = {}
            const seen = {}
            claudeRun = claude.run(chatId, data.system, prompt, model, line => {
                let ev
                try { ev = JSON.parse(line) } catch (e) { return }
                if (ev.type === "stream_event" && ev.event) {
                    const e = ev.event
                    if (e.type === "content_block_start" && e.content_block && e.content_block.type === "text") { blocks[e.index] = true; apply(index, { type: "text-start" }) }
                    else if (e.type === "content_block_delta" && e.delta && e.delta.type === "text_delta" && blocks[e.index]) apply(index, { type: "text-delta", delta: e.delta.text || "" })
                    else if (e.type === "content_block_stop") delete blocks[e.index]
                } else if (ev.type === "assistant" && ev.message) {
                    for (const c of ev.message.content || [])
                        if (c.type === "tool_use" && !seen[c.id]) { seen[c.id] = true; apply(index, { type: "tool-input-available", toolCallId: c.id, toolName: String(c.name).replace(/^mcp__hugz__/, ""), input: c.input }) }
                } else if (ev.type === "user" && ev.message) {
                    for (const c of ev.message.content || [])
                        if (c.type === "tool_result") apply(index, c.is_error ? { type: "tool-output-error", toolCallId: c.tool_use_id } : { type: "tool-output-available", toolCallId: c.tool_use_id, output: claudeOutput(c.content) })
                }
            }, err => {
                saveClaude(text, index)
                finish(index, err)
            })
        })
    }

    function saveClaude(text, index) {
        const row = messages.get(index)
        if (!row) return
        const reply = row.text
        const chip = JSON.parse(row.chip || "null")
        const parts = JSON.parse(row.tools).map(t => {
            const part = { type: "tool-" + t.name, toolCallId: t.id, input: t.input || {}, state: t.state === "error" ? "output-error" : t.state === "denied" ? "output-denied" : "output-available" }
            if (t.state === "error") part.errorText = qsTr("Failed")
            else if (t.output !== undefined) part.output = t.output
            return part
        })
        if (reply) parts.push({ type: "text", text: reply })
        api.call("GET", "/api/chats/" + chatId, null, (status, data) => {
            const all = status === 200 && data && data.messages ? data.messages : []
            all.push({ id: "u" + Date.now(), role: "user", parts: [{ type: "text", text: text }] })
            if (parts.length) all.push({ id: "a" + Date.now(), role: "assistant", parts: parts, metadata: chip })
            api.call("PUT", "/api/chats/" + chatId, { messages: all }, () => {})
        })
    }

    readonly property var fileWrites: ["filesWrite", "filesRename", "filesDelete"]

    function rowOf(callId) {
        for (let i = messages.count - 1; i >= 0; i--) if (JSON.parse(messages.get(i).tools).some(t => t.id === callId)) return i
        return -1
    }

    function local(index, callId, name, input) {
        if (fileWrites.indexOf(name) >= 0 && !files.trustedFor(input)) {
            updateTools(index, t => { const x = t.find(y => y.id === callId); if (x) x.state = "ask" })
            return
        }
        runLocal(callId, name, input)
    }

    function runLocal(callId, name, input) {
        const result = files.run(name, input)
        if (!result.error) {
            const paths = [result.path, result.to].concat((result.hits || []).slice(0, 3).map(h => h.path)).filter(Boolean)
            const op = name === "filesWrite" ? "saved" : name === "filesRename" ? "renamed" : name === "filesDelete" ? "trashed" : name === "filesSearch" ? "found" : "read"
            const next = touched.filter(x => paths.indexOf(x.path) < 0)
            for (const p of paths) next.unshift({ path: p, label: files.pretty(p), op: op })
            touched = next.slice(0, 30)
            fileWork(chatId, busy, touched)
        }
        api.call("POST", "/api/local", { chatId: chatId, callId: callId, result: result }, () => {})
    }

    function answer(tool, approved) {
        const next = Object.assign({}, answered)
        next[tool.id] = true
        answered = next
        if (tool.state === "ask") {
            const i = rowOf(tool.id)
            if (i >= 0) updateTools(i, t => { const x = t.find(y => y.id === tool.id); if (x) x.state = approved ? "running" : "denied" })
            if (approved) runLocal(tool.id, tool.name, tool.input || {})
            else api.call("POST", "/api/local", { chatId: chatId, callId: tool.id, result: { status: "declined", note: "The user said no. Don't do it; ask what they'd like instead." } }, () => {})
            return
        }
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

        Rectangle {
            id: filesChip
            visible: view.touched.length > 0
            x: 28 + 260
            anchors.verticalCenter: parent.verticalCenter
            height: 32
            width: chipRow.implicitWidth + 24
            radius: 16
            color: view.inFiles ? Qt.rgba(0.18, 0.9, 0.65, 0.1) : P.surface2
            border.color: view.inFiles ? Qt.rgba(0.18, 0.9, 0.65, 0.35) : P.line
            Row {
                id: chipRow
                x: 12
                spacing: 7
                anchors.verticalCenter: parent.verticalCenter
                Icon {
                    name: "folder"; size: 15; color: view.inFiles ? P.mint : P.muted
                    anchors.verticalCenter: parent.verticalCenter
                    SequentialAnimation on opacity {
                        running: view.inFiles; loops: Animation.Infinite
                        NumberAnimation { to: 0.4; duration: 600 }
                        NumberAnimation { to: 1; duration: 600 }
                    }
                }
                Text {
                    text: view.inFiles ? qsTr("Working in your files · %1").arg(view.touched.length) : qsTr("Touched %n file(s)", "", view.touched.length)
                    color: view.inFiles ? P.mint : P.muted; font.family: P.body; font.pixelSize: 12.5; font.weight: Font.DemiBold
                    anchors.verticalCenter: parent.verticalCenter
                }
            }
            HoverHandler { id: chipHover; cursorShape: Qt.PointingHandCursor }
            TapHandler { onTapped: touchedPop.visible = !touchedPop.visible }
        }

        Row {
            anchors.right: parent.right
            anchors.rightMargin: 20
            anchors.verticalCenter: parent.verticalCenter
            spacing: 6
            visible: view.agent !== null
            PillButton {
                visible: !!(view.agent && view.agent.job)
                tone: "soft"
                implicitHeight: 36; leftPadding: 16; rightPadding: 16; font.pixelSize: 13
                text: view.running ? qsTr("Working…") : qsTr("▶  Run now")
                enabled: !view.running
                onClicked: view.runNow()
            }
            ComboBox {
                id: modelPicker
                width: 220
                implicitHeight: 36
                model: [{ id: "", label: qsTr("Auto (Light / Balanced / Smart)") }].concat(view.models ? view.models.models : [])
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

    Rectangle {
        id: touchedPop
        visible: false
        z: 20
        x: filesChip.x
        y: header.height - 6
        width: 340
        height: Math.min(popCol.implicitHeight + 24, 360)
        radius: 18
        color: P.surface2
        border.color: P.line
        clip: true
        Column {
            id: popCol
            x: 12; y: 12; width: parent.width - 24; spacing: 2
            Text { text: qsTr("What this Hugz touched"); color: P.faint; font.family: P.mono; font.pixelSize: 11; font.capitalization: Font.AllUppercase; bottomPadding: 6 }
            Repeater {
                model: view.touched
                Row {
                    width: popCol.width
                    height: 30
                    spacing: 8
                    Rectangle {
                        width: 58; height: 20; radius: 10; anchors.verticalCenter: parent.verticalCenter
                        color: modelData.op === "trashed" ? Qt.rgba(1, 0.37, 0.34, 0.14) : modelData.op === "saved" || modelData.op === "renamed" ? Qt.rgba(1, 0.77, 0.24, 0.14) : Qt.rgba(1, 1, 1, 0.06)
                        Text { anchors.centerIn: parent; text: modelData.op; font.family: P.body; font.pixelSize: 11; font.weight: Font.DemiBold; color: modelData.op === "trashed" ? P.coral : modelData.op === "saved" || modelData.op === "renamed" ? P.sun : P.muted }
                    }
                    Text {
                        width: parent.width - 66; anchors.verticalCenter: parent.verticalCenter
                        text: modelData.label; elide: Text.ElideMiddle; color: P.fg; font.family: P.body; font.pixelSize: 13
                        HoverHandler { cursorShape: Qt.PointingHandCursor }
                        TapHandler { onTapped: Qt.openUrlExternally("file://" + (modelData.op === "trashed" ? modelData.path.substring(0, modelData.path.lastIndexOf("/")) : modelData.path)) }
                    }
                }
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
            required property string chip
            required property string run
            width: list.width
            readonly property var chipData: JSON.parse(chip || "null")
            height: bubble.height
            readonly property var toolList: JSON.parse(tools)
            readonly property real maxWidth: Math.min(760, list.width - 64)

            Item {
                id: bubble
                x: row.role === "user" ? (list.width - width) / 2 + (row.maxWidth - width) / 2 : (list.width - row.maxWidth) / 2
                width: row.role === "user" ? (row.run !== "" ? row.maxWidth : Math.min(row.maxWidth * 0.8, userText.implicitWidth + 32)) : row.maxWidth
                height: row.role === "user" ? (row.run !== "" ? 24 : userText.implicitHeight + 22) : assistantCol.implicitHeight

                Row {
                    visible: row.role === "user" && row.run !== ""
                    anchors.centerIn: parent
                    spacing: 10
                    Rectangle { width: 60; height: 1; color: P.line; anchors.verticalCenter: parent.verticalCenter }
                    Text { text: row.run === "schedule" ? qsTr("⏰ Scheduled run") : qsTr("▶ Run now"); color: P.faint; font.family: P.body; font.pixelSize: 12 }
                    Rectangle { width: 60; height: 1; color: P.line; anchors.verticalCenter: parent.verticalCenter }
                }
                Rectangle {
                    visible: row.role === "user" && row.run === ""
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
                    Row {
                        spacing: 8
                        height: 28
                        visible: row.chipData !== null || smarterBtn.visible
                        Rectangle {
                            visible: row.chipData !== null
                            height: 24
                            width: chipText.implicitWidth + 30
                            radius: 12
                            color: "transparent"
                            border.color: P.line
                            anchors.verticalCenter: parent.verticalCenter
                            Rectangle {
                                x: 10; width: 6; height: 6; radius: 3
                                anchors.verticalCenter: parent.verticalCenter
                                color: !row.chipData ? P.mint : row.chipData.tier === "smart" ? P.grape : row.chipData.tier === "light" ? P.sky : P.mint
                            }
                            Text {
                                id: chipText
                                x: 22
                                anchors.verticalCenter: parent.verticalCenter
                                text: !row.chipData ? "" : (row.chipData.auto ? qsTr("Auto · ") : "") + (row.chipData.tier ? row.chipData.tier.charAt(0).toUpperCase() + row.chipData.tier.slice(1) + " · " : "") + row.chipData.modelLabel + (row.chipData.fellBack ? "  ↻" + row.chipData.fellBack : "")
                                color: P.muted; font.family: P.body; font.pixelSize: 11.5
                            }
                        }
                        Text {
                            id: smarterBtn
                            visible: row.index === messages.count - 1 && !view.busy && view.lastText !== "" && (!row.chipData || row.chipData.tier !== "smart")
                            text: qsTr("✦ Try a smarter model")
                            color: smarterHover.hovered ? P.fg : P.muted
                            font.family: P.body; font.pixelSize: 11.5; font.weight: Font.DemiBold
                            anchors.verticalCenter: parent.verticalCenter
                            HoverHandler { id: smarterHover; cursorShape: Qt.PointingHandCursor }
                            TapHandler { onTapped: view.smarter() }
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
            onStop: view.stop()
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


    let currentTab = "unread";
let selectedConversationId = null;
let selectedConversation = null;
let smsConversations = [];
let viewedConversationIds = new Set();

async function loadSmsMembers() {
    const select = document.getElementById("recipientMember");

    try {
        select.innerHTML = '<option value="">Inapakia washirika...</option>';

        const response = await fetch("https://kms-api-f5rm.onrender.com/api/members");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Imeshindikana kupata washirika.");
        }

        const members = result.members || [];

        select.innerHTML = '<option value="">Chagua muumini...</option>';

        members.forEach(member => {
            const name = [
                member.firstName,
                member.middleName,
                member.lastName
            ].filter(Boolean).join(" ");

            const option = document.createElement("option");
            option.value = member._id;
            option.textContent = name || "Muumini";
            option.dataset.phone = member.phone || member.mobile || "";

            select.appendChild(option);
        });

    } catch (error) {
        console.error("Load SMS members error:", error);
        select.innerHTML = '<option value="">Imeshindikana kupata washirika</option>';
        showToast(error.message);
    }
}
async function loadSmsConversations() {
    const list = document.getElementById("smsMessageList");

    try {
        list.innerHTML = `
            <div class="sms-empty">
                <p>Inapakia mazungumzo...</p>
            </div>`;

        const response = await fetch(
            "https://kms-api-f5rm.onrender.com/api/sms/conversations"
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Imeshindikana kupata ujumbe.");
        }

        smsConversations = result.conversations || [];

        updateStats();
        renderMessages();

    } catch (error) {
        console.error("SMS conversations error:", error);

        list.innerHTML = `
            <div class="sms-empty">
                <p>${escapeHtml(error.message)}</p>
            </div>`;
    }
}

function getLastMessage(conversation) {
    const messages = conversation.messages || [];
    return messages.length ? messages[messages.length - 1] : null;
}

function hasMemberMessages(conversation) {
    return (conversation.messages || []).some(
        message => message.senderRole === "member"
    );
}

function hasAdminMessages(conversation) {
    return (conversation.messages || []).some(
        message => message.senderRole === "admin"
    );
}

function isConversationUnread(conversation) {
    const last = getLastMessage(conversation);

    return Boolean(
        last &&
        last.senderRole === "member" &&
        !viewedConversationIds.has(String(conversation._id))
    );
}

function updateStats() {
    const received = smsConversations.filter(hasMemberMessages);
    const sent = smsConversations.filter(hasAdminMessages);
    const unread = smsConversations.filter(isConversationUnread);

    document.getElementById("receivedCount").textContent = received.length;
    document.getElementById("sentCount").textContent = unread.length;
    document.getElementById("unreadCount").textContent = unread.length;
    document.getElementById("unreadBadge").textContent = unread.length;
    document.getElementById("inboxBadge").textContent = smsConversations.length;

    document.getElementById("repliedCount").textContent =
        smsConversations.filter(conversation => {
            const messages = conversation.messages || [];
            return messages.some(m => m.senderRole === "member") &&
                   messages.some(m => m.senderRole === "admin");
        }).length;
}

function switchTab(tab, button) {
    currentTab = tab;

    document.getElementById("smsCompose").classList.remove("show");
    document.getElementById("smsToolbar").style.display = "flex";
    document.getElementById("smsMessageList").style.display = "block";

    document.querySelectorAll(".sms-tab").forEach(btn => {
        btn.classList.remove("active");
    });

    if (button) button.classList.add("active");

    if (tab === "inbox" || tab === "unread") {
        renderMessages();
    }
}

function showCompose(button) {
    currentTab = "compose";

    document.getElementById("smsToolbar").style.display = "none";
    document.getElementById("smsMessageList").style.display = "none";
    document.getElementById("smsCompose").classList.add("show");

    document.querySelectorAll(".sms-tab").forEach(btn => {
        btn.classList.remove("active");
    });

    if (button && button.classList.contains("sms-tab")) {
        button.classList.add("active");
    } else {
        document.querySelectorAll(".sms-tab")[2].classList.add("active");
    }
}

function renderMessages() {
    const list = document.getElementById("smsMessageList");
    const search = document.getElementById("smsSearch").value.toLowerCase();
    const filter = document.getElementById("smsFilter").value;

    let conversations = smsConversations.filter(conversation => {
        if (currentTab === "unread") return isConversationUnread(conversation);
        if (currentTab === "inbox") return true;
        return false;
    });

    if (filter === "unread" && currentTab === "inbox") {
        conversations = conversations.filter(isConversationUnread);
    }

    if (filter === "read" && currentTab === "inbox") {
        conversations = conversations.filter(c => !isConversationUnread(c));
    }

    conversations = conversations.filter(conversation => {
        const last = getLastMessage(conversation);
        const name = conversation.memberName || "";
        const phone = conversation.phone || "";
        const message = last?.body || "";

        return (
            name.toLowerCase().includes(search) ||
            phone.toLowerCase().includes(search) ||
            message.toLowerCase().includes(search)
        );
    });

    conversations.sort(
        (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
    );

    if (!conversations.length) {
        list.innerHTML = `
            <div class="sms-empty">
                <i class="fa-regular fa-envelope-open"></i>
                <p>Hakuna ujumbe uliopatikana.</p>
            </div>`;
        updateStats();
        return;
    }

    list.innerHTML = conversations.map(conversation => {
        const last = getLastMessage(conversation);
        const unread = isConversationUnread(conversation);

        return `
            <div class="sms-message ${unread && currentTab === "inbox" ? "unread" : ""}"
                 onclick="openMessage('${conversation._id}')">

                <div class="sms-avatar">
                    ${escapeHtml((conversation.memberName || "W").charAt(0).toUpperCase())}
                </div>

                <div class="sms-message-info">
                    <div class="sms-message-top">
                        <strong>${escapeHtml(conversation.memberName || "Muumini")}</strong>
                        <small>${formatDate(conversation.lastMessageAt)}</small>
                    </div>

                    <p>${escapeHtml(last?.body || "Hakuna ujumbe.")}</p>
                </div>

                ${unread && currentTab === "inbox"
                    ? '<div class="sms-unread-dot"></div>' : ''}
            </div>`;
    }).join("");

    updateStats();
}

async function openMessage(id) {
    try {
        selectedConversationId = String(id);

        const response = await fetch(
            `https://kms-api-f5rm.onrender.com/api/sms/conversations/${id}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Imeshindikana kufungua mazungumzo.");
        }

        selectedConversation = result.conversation;

        viewedConversationIds.add(String(id));

        const conversation = selectedConversation;
        const messages = conversation.messages || [];

        document.getElementById("detailSender").textContent =
            `${conversation.memberName} • ${conversation.phone || "Hakuna simu"}`;

        document.getElementById("detailDate").textContent =
            formatDate(conversation.lastMessageAt);

        document.getElementById("detailMessage").innerHTML =
            messages.map(message => `
                <div class="sms-chat-row ${message.senderRole === "admin" ? "sms-chat-admin" : "sms-chat-member"}">
                    <div class="sms-chat-bubble">
                        <div class="sms-chat-sender">
                            ${escapeHtml(message.senderName || (message.senderRole === "admin" ? "Kanisa" : conversation.memberName))}
                        </div>
                        <div class="sms-chat-time">
                            ${formatDate(message.sentAt)}
                        </div>
                        <div class="sms-chat-text">${escapeHtml(message.body)}</div>
                    </div>
                </div>
            `).join("");

        document.getElementById("replySection").style.display =
            conversation.status === "active" ? "block" : "none";

        document.getElementById("replyText").value = "";

        document.getElementById("smsModal").classList.add("show");

        updateStats();
        renderMessages();

    } catch (error) {
        console.error(error);
        showToast(error.message);
    }
}

function closeSmsModal() {
    document.getElementById("smsModal").classList.remove("show");
}

async function sendReply() {
    const reply = document.getElementById("replyText").value.trim();

    if (!reply) {
        showToast("Tafadhali andika ujumbe kwanza.");
        return;
    }

    if (!selectedConversationId) {
        showToast("Mazungumzo hayajachaguliwa.");
        return;
    }

    try {
        const response = await fetch(
            `https://kms-api-f5rm.onrender.com/api/sms/conversations/${selectedConversationId}/reply`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ message: reply })
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Imeshindikana kutuma jibu.");
        }

        document.getElementById("replyText").value = "";

        showToast("Jibu limehifadhiwa kwenye mazungumzo.");

        await loadSmsConversations();
        await openMessage(selectedConversationId);

    } catch (error) {
        console.error("SMS reply error:", error);
        showToast(error.message);
    }
}


    function changeRecipientType() {
        const type = document.getElementById("recipientType").value;

        document.getElementById("singleRecipient").style.display =
            type === "single" ? "flex" : "none";

        document.getElementById("groupRecipient").style.display =
            type === "group" ? "flex" : "none";
    }

    function updateCounter() {
        const length = document.getElementById("smsBody").value.length;
        document.getElementById("smsCharacters").textContent = length;
    }

document.getElementById("smsForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    const type = document.getElementById("recipientType").value;
    const memberId = document.getElementById("recipientMember").value;
    const message = document.getElementById("smsBody").value.trim();
    const subject = document.getElementById("smsSubject").value.trim();

    if (type !== "single") {
        showToast("Kwa sasa unaweza kutuma ujumbe kwa muumini mmoja mmoja.");
        return;
    }

    if (!memberId) {
        showToast("Tafadhali chagua muumini.");
        return;
    }

    if (!message) {
        showToast("Andika ujumbe kwanza.");
        return;
    }

    const submitButton = this.querySelector('button[type="submit"]');

    try {
        submitButton.disabled = true;
        submitButton.textContent = "Inatuma...";

        const response = await fetch("https://kms-api-f5rm.onrender.com/api/sms/send", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                memberId,
                subject,
                message
            })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Imeshindikana kuhifadhi ujumbe.");
        }

        this.reset();
        updateCounter();

        showToast("Ujumbe umehifadhiwa kwenye database.");
        await loadSmsConversations();

        switchTab("sent", document.querySelectorAll(".sms-tab")[1]);

    } catch (error) {
        console.error("SMS Error:", error);
        showToast(error.message);
    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Tuma Ujumbe';
    }
});
    function formatDate(date) {
        return new Date(date).toLocaleString("sw-TZ", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function escapeHtml(value) {
        return String(value || "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function showToast(message) {
        const toast = document.getElementById("smsToast");
        toast.textContent = message;
        toast.classList.add("show");

        setTimeout(() => {
            toast.classList.remove("show");
        }, 3500);
    }

    document.getElementById("smsModal").addEventListener("click", function(e) {
        if (e.target === this) closeSmsModal();
    });
loadSmsMembers();
    loadSmsConversations();


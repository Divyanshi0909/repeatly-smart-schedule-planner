
const weekdays = {
    sun: 0, sunday: 0,
    mon: 1, monday: 1,
    tue: 2, tuesday: 2,
    wed: 3, wednesday: 3,
    thu: 4, thursday: 4,
    fri: 5, friday: 5,
    sat: 6, saturday: 6
};

const months = {
    jan: 0, feb: 1, mar: 2, apr: 3,
    may: 4, jun: 5, jul: 6, aug: 7,
    sep: 8, oct: 9, nov: 10, dec: 11
};

let schedules = [];

const $ = id => document.getElementById(id);

function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function parseLocalDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function showMessage(message, type = "success") {
    $("message").textContent = message;
    $("message").className = "message " + type;
}

function getScheduleDetails(input, start) {

    // Extract time
    const timeMatch = input.match(
        /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i
    );

    if (!timeMatch) {
        throw new Error("Enter a time like 'at 6pm' or 'at 9:30am'.");
    }

    let hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2] || 0);
    const period = timeMatch[3].toLowerCase();

    if (hour < 1 || hour > 12 || minute > 59) {
        throw new Error("Please enter a valid time.");
    }

    if (period === "pm" && hour !== 12) hour += 12;
    if (period === "am" && hour === 12) hour = 0;

    // Extract optional end date
    const endMatch = input.match(
        /\buntil\s+(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:\s+(\d{4}))?\b/i
    );

    let endDate = null;

    if (endMatch) {
        const day = Number(endMatch[1]);
        const month = months[endMatch[2].toLowerCase()];

        let year = Number(endMatch[3] || start.getFullYear());

        endDate = new Date(year, month, day);

        if (
            endDate.getFullYear() !== year ||
            endDate.getMonth() !== month ||
            endDate.getDate() !== day
        ) {
            throw new Error("The end date is not a valid calendar date.");
        }

        // If no year was supplied, use the next year
        // when the date has already passed.
        if (!endMatch[3] && endDate < start) {
            year++;
            endDate = new Date(year, month, day);
        }

        if (endDate < start) {
            throw new Error("End date cannot be before the start date.");
        }
    }

    // Identify recurrence type
    const daily = /\bevery\s+day\b/i.test(input);

    const monthlyDayMatch = input.match(
        /\bevery\s+(\d{1,2})(?:st|nd|rd|th)\b/i
    );

    const monthly = monthlyDayMatch ||
        /\bevery\s+month\b/i.test(input);

    const dayMatches = [
        ...input.matchAll(
            /\b(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi
        )
    ];

    const selectedDays = [
        ...new Set(
            dayMatches.map(match => weekdays[match[1].toLowerCase()])
        )
    ];

    if (!daily && !monthly && selectedDays.length === 0) {
        throw new Error(
            "Unsupported schedule. Try 'Every Monday', 'Every day' or 'Every 31st'."
        );
    }

    return {
        hour,
        minute,
        endDate,
        daily,
        monthly: Boolean(monthly),
        monthlyDay: monthlyDayMatch
            ? Number(monthlyDayMatch[1])
            : start.getDate(),
        selectedDays
    };
}

function generateSchedule(event) {

    if (event) event.preventDefault();

    const input = $("scheduleInput").value.trim();
    const startValue = $("startDate").value;
    const count = Number($("count").value);

    schedules = [];
    renderTable();
    updateStats();

    if (!input || !startValue) {
        showMessage("Please fill in all required fields.", "error");
        return;
    }

    if (!Number.isInteger(count) || count < 1 || count > 100) {
        showMessage("Choose between 1 and 100 occurrences.", "error");
        return;
    }

    const start = parseLocalDate(startValue);

    try {

        const details = getScheduleDetails(input, start);

        let current = new Date(start);
        let attempts = 0;

        while (
            schedules.length < count &&
            attempts < 36600
        ) {

            if (details.endDate && current > details.endDate) {
                break;
            }

            let matches = false;

            if (details.daily) {
                matches = true;
            }

            else if (details.monthly) {
                matches =
                    current.getDate() === details.monthlyDay;
            }

            else {
                matches = details.selectedDays.includes(
                    current.getDay()
                );
            }

            if (matches) {

                const occurrence = new Date(current);

                occurrence.setHours(
                    details.hour,
                    details.minute,
                    0,
                    0
                );

                schedules.push({
                    date: occurrence,
                    completed: false
                });
            }

            current.setDate(current.getDate() + 1);
            attempts++;
        }

        if (schedules.length === 0) {
            throw new Error(
                "No matching occurrences found before the end date. Try another date."
            );
        }

        showMessage(
            `Success! ${schedules.length} occurrences generated.`,
            "success"
        );

        renderTable();
        updateStats();

    } catch (error) {
        showMessage(error.message, "error");
    }
}

// Format date
function formatDate(date) {
    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

// Format weekday
function formatDay(date) {
    return date.toLocaleDateString("en-US", {
        weekday: "long"
    });
}

// Format time
function formatTime(date) {
    return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

// Render schedule table
function renderTable() {

    const result = $("result");
    const search = $("searchInput").value.toLowerCase();
    const filter = $("filterStatus").value;

    result.innerHTML = "";

    const filtered = schedules
        .map((item, index) => ({ ...item, index }))
        .filter(item => {

            const matchesSearch =
                formatDate(item.date).toLowerCase().includes(search) ||
                formatDay(item.date).toLowerCase().includes(search) ||
                formatTime(item.date).toLowerCase().includes(search);

            const matchesFilter =
                filter === "all" ||
                (filter === "completed" && item.completed) ||
                (filter === "pending" && !item.completed);

            return matchesSearch && matchesFilter;
        });

    if (filtered.length === 0) {
        result.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    <div class="empty-icon">🔍</div>
                    <strong>No matching schedules</strong>
                    <p>Try changing your search or filter.</p>
                </td>
            </tr>
        `;

        $("tableSummary").textContent =
            `Showing 0 of ${schedules.length} schedules`;

        return;
    }

    filtered.forEach(item => {

        const row = document.createElement("tr");

        if (item.completed) {
            row.classList.add("completed-row");
        }

        const checkboxCell = document.createElement("td");
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.className = "task-check";
        checkbox.checked = item.completed;
        checkbox.dataset.index = item.index;
        checkbox.setAttribute(
            "aria-label",
            `Mark occurrence ${item.index + 1} complete`
        );

        checkboxCell.appendChild(checkbox);

        const cells = [
            item.index + 1,
            formatDate(item.date),
            formatDay(item.date),
            formatTime(item.date)
        ];

        row.appendChild(checkboxCell);

        cells.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");
        const badge = document.createElement("span");

        badge.className = item.completed
            ? "status completed"
            : "status pending";

        badge.textContent = item.completed
            ? "✓ Completed"
            : "● Pending";

        statusCell.appendChild(badge);
        row.appendChild(statusCell);

        result.appendChild(row);
    });

    $("tableSummary").textContent =
        `Showing ${filtered.length} of ${schedules.length} schedules`;
}

// Handle checklist changes
$("result").addEventListener("change", event => {

    if (!event.target.classList.contains("task-check")) return;

    const index = Number(event.target.dataset.index);

    schedules[index].completed = event.target.checked;

    renderTable();
    updateStats();
});

// Update dashboard statistics
function updateStats() {

    const total = schedules.length;

    const completed = schedules.filter(
        item => item.completed
    ).length;

    const remaining = total - completed;

    const percentage = total
        ? Math.round((completed / total) * 100)
        : 0;

    $("totalCount").textContent = total;
    $("completedCount").textContent = completed;
    $("remainingCount").textContent = remaining;

    $("progressText").textContent = percentage + "%";
    $("progressLabel").textContent =
        percentage + "% completed";

    $("progressBar").style.width = percentage + "%";

    $("progressDetail").textContent =
        `${completed} of ${total} completed`;
}

// Copy schedule
async function copySchedule() {

    if (!schedules.length) {
        showMessage("Generate a schedule before copying.", "error");
        return;
    }

    const text = [
        "No.\tDate\tDay\tTime\tStatus",
        ...schedules.map((item, index) =>
            [
                index + 1,
                formatDate(item.date),
                formatDay(item.date),
                formatTime(item.date),
                item.completed ? "Completed" : "Pending"
            ].join("\t")
        )
    ].join("\n");

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
        } else {
            const textarea = document.createElement("textarea");
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();

            const copied = document.execCommand("copy");
            textarea.remove();

            if (!copied) throw new Error("Copy failed");
        }

        showMessage("Schedule copied successfully!", "success");

    } catch {
        showMessage("Could not copy. Try using CSV download.", "error");
    }
}

// Download CSV
function downloadCSV() {

    if (!schedules.length) {
        showMessage("Generate a schedule before downloading.", "error");
        return;
    }

    const rows = [
        ["No.", "Date", "Day", "Time", "Status"]
    ];

    schedules.forEach((item, index) => {
        rows.push([
            index + 1,
            formatDate(item.date),
            formatDay(item.date),
            formatTime(item.date),
            item.completed ? "Completed" : "Pending"
        ]);
    });

    const csv = "\uFEFF" + rows.map(row =>
        row.map(value =>
            `"${String(value).replace(/"/g, '""')}"`
        ).join(",")
    ).join("\r\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Repeatly-Schedule.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showMessage("CSV downloaded successfully!", "success");
}

// Reset everything
function resetDashboard() {

    schedules = [];

    $("scheduleInput").value = "";
    $("startDate").value = localDateString();
    $("count").value = 10;
    $("searchInput").value = "";
    $("filterStatus").value = "all";

    showMessage("Dashboard has been reset.", "success");

    renderTable();
    updateStats();
}

// Event listeners
$("scheduleForm").addEventListener("submit", generateSchedule);

$("resetBtn").addEventListener("click", resetDashboard);

$("copyBtn").addEventListener("click", copySchedule);

$("csvBtn").addEventListener("click", downloadCSV);

$("searchInput").addEventListener("input", renderTable);

$("filterStatus").addEventListener("change", renderTable);

// Quick example buttons
document.querySelectorAll(".example-btn").forEach(button => {

    button.addEventListener("click", () => {
        $("scheduleInput").value = button.dataset.example;
        $("scheduleInput").focus();
    });

});

// Initial dashboard setup
$("startDate").value = localDateString();

renderTable();
updateStats();

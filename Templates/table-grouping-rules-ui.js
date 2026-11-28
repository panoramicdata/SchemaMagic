// Show notification about unused rules (only for edge cases now)
function showUnusedRulesNotification(unusedRules) {
	const notification = getOrCreateUnusedRulesNotification();
	notification.replaceChildren(
		createNotificationHeader(unusedRules.length),
		createNotificationBody(unusedRules),
	);
	notification.style.display = "block";
}

function closeUnusedRulesNotification() {
	const notification = document.getElementById("unused-rules-notification");
	if (notification) {
		notification.style.display = "none";
	}
}

// Remove all unused rules at once (still available for manual use)
function removeAllUnusedRules() {
	const unusedRules = analyzeUnusedRules();

	if (unusedRules.length === 0) {
		alert("No unused rules to remove!");
		return;
	}

	// Descending order avoids index shifting while splicing
	const indicesToRemove = unusedRules
		.map((item) => item.index)
		.sort((a, b) => b - a);

	indicesToRemove.forEach((index) => {
		tableGroupingRules.splice(index, 1);
	});

	populateRulesUI();
	closeUnusedRulesNotification();

	alert(`Successfully removed ${indicesToRemove.length} unused rule(s)!`);
}

function populateRulesUI() {
	const container = document.getElementById("rules-container");
	container.replaceChildren();

	tableGroupingRules.forEach((rule, index) => {
		container.appendChild(createRuleElement(rule, index));
	});

	initializeSortable();
}

function createRuleInput(type, className, value, onChange) {
	const input = createElement("input", className);
	input.type = type;
	input.value = value;
	input.addEventListener("change", () => onChange(input.value));
	return input;
}

function createRuleHeaderRow(rule, index) {
	const row = createElement("div", "rule-row");

	const checkbox = createElement("input", "rule-checkbox");
	checkbox.type = "checkbox";
	checkbox.id = `rule-enabled-${index}`;
	checkbox.checked = Boolean(rule.enabled);
	checkbox.addEventListener("change", () => toggleRuleEnabled(index));
	row.appendChild(checkbox);

	const nameInput = createRuleInput("text", "rule-name-input", rule.name, (v) =>
		updateRuleName(index, v),
	);
	nameInput.placeholder = "Rule Name";
	row.appendChild(nameInput);

	row.appendChild(
		createIconButton(
			"btn-icon-picker",
			"Select Icon",
			String(rule.icon),
			"",
			() => openIconPicker(index),
		),
	);

	const colorInput = createRuleInput("color", "rule-color-input", rule.color, (v) =>
		updateRuleColor(index, v),
	);
	colorInput.title = "Choose Color";
	row.appendChild(colorInput);

	row.appendChild(
		createIconButton(
			"btn-delete-rule",
			"Delete Rule",
			"fas fa-trash",
			"",
			() => deleteRule(index),
		),
	);
	return row;
}

function createRulePatternRow(rule, index) {
	const row = createElement("div", "rule-row");
	const patternInput = createRuleInput(
		"text",
		"rule-pattern-input",
		rule.pattern,
		(v) => updateRulePattern(index, v),
	);
	patternInput.placeholder = "Regex Pattern (e.g., User|Customer|Person)";
	row.appendChild(patternInput);
	row.appendChild(
		createIconButton(
			"btn-test-pattern",
			"Test Pattern",
			"fas fa-flask",
			"Test",
			() => testPattern(index),
		),
	);
	return row;
}

function createRuleElement(rule, index) {
	const div = createElement("div", "rule-item");
	div.dataset.index = index;
	div.setAttribute("draggable", "true");

	const handle = createElement("div", "rule-drag-handle");
	handle.title = "Drag to reorder";
	handle.appendChild(createElement("i", "fas fa-grip-vertical"));
	div.appendChild(handle);

	const content = createElement("div", "rule-content");
	content.appendChild(createRuleHeaderRow(rule, index));
	content.appendChild(createRulePatternRow(rule, index));
	const matches = createElement("div", "rule-matches");
	matches.id = `rule-matches-${index}`;
	content.appendChild(matches);
	div.appendChild(content);

	return div;
}

function moveDraggedElement(draggedElement, item, event) {
	const bounding = item.getBoundingClientRect();
	const offset = event.clientY - bounding.top;
	const before = offset > bounding.height / 2 ? item.nextSibling : item;
	item.parentNode.insertBefore(draggedElement, before);
}

function attachDragHandlers(item, getDragged, setDragged) {
	item.addEventListener("dragstart", (e) => {
		setDragged(item);
		item.classList.add("dragging");
		e.dataTransfer.effectAllowed = "move";
		e.dataTransfer.setData("text/plain", item.dataset.index);
	});

	item.addEventListener("dragend", () => {
		item.classList.remove("dragging");
	});

	item.addEventListener("dragover", (e) => {
		e.preventDefault();
		e.dataTransfer.dropEffect = "move";
		const dragged = getDragged();
		if (dragged && dragged !== item) {
			moveDraggedElement(dragged, item, e);
		}
	});

	item.addEventListener("drop", (e) => {
		e.preventDefault();
		e.stopPropagation();
	});
}

// Drag-and-drop sorting using the HTML5 Drag and Drop API
function initializeSortable() {
	const container = document.getElementById("rules-container");
	let draggedElement = null;

	container.querySelectorAll(".rule-item").forEach((item) => {
		attachDragHandlers(
			item,
			() => draggedElement,
			(element) => {
				draggedElement = element;
			},
		);
	});

	container.addEventListener("dragover", (e) => {
		e.preventDefault();
		e.dataTransfer.dropEffect = "move";
	});
}

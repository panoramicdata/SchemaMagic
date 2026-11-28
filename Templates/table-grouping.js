// Table Grouping Rules Management

function createElement(tag, className, text) {
	const element = document.createElement(tag);
	if (className) {
		element.className = className;
	}
	if (text !== undefined) {
		element.textContent = text;
	}
	return element;
}

function createIconButton(className, title, iconClass, label, onClick) {
	const button = createElement("button", className);
	button.title = title;
	button.appendChild(createElement("i", iconClass));
	if (label) {
		button.appendChild(document.createTextNode(` ${label}`));
	}
	button.addEventListener("click", onClick);
	return button;
}

function setModalVisibility(ids, display) {
	ids.forEach((id) => {
		document.getElementById(id).style.display = display;
	});
}

const GROUPING_MODAL_IDS = ["grouping-modal-overlay", "grouping-modal"];
const ICON_PICKER_IDS = ["icon-picker-overlay", "icon-picker-modal"];

// Open the table grouping dialog
function openTableGroupingDialog() {
	autoRemoveUnusedRules();
	populateRulesUI();
	analyzeUnusedRules();
	setModalVisibility(GROUPING_MODAL_IDS, "block");
}

function closeTableGroupingDialog() {
	setModalVisibility(GROUPING_MODAL_IDS, "none");
}

// Returns the entity names matched by a rule, or null when its pattern is invalid
function findRuleMatches(rule, entityNames) {
	try {
		const regex = compileRulePattern(rule.pattern);
		return entityNames.filter((name) => regex.test(name));
	} catch (e) {
		return null;
	}
}

// Automatically remove unused rules without confirmation
function autoRemoveUnusedRules() {
	const entityNames = Object.keys(entities);
	const rulesToKeep = tableGroupingRules.filter((rule) => {
		if (rule.pattern === ".*") {
			return true;
		}
		const matches = findRuleMatches(rule, entityNames);
		return matches !== null && matches.length > 0;
	});

	const removedCount = tableGroupingRules.length - rulesToKeep.length;
	if (removedCount > 0) {
		tableGroupingRules = rulesToKeep;
		saveTableGroupingRulesToStorage();
	}
	console.log("Auto-removed unused rules:", removedCount);
}

// Analyze which rules don't match any tables (for informational purposes only)
function analyzeUnusedRules() {
	const entityNames = Object.keys(entities);
	const unusedRules = [];

	tableGroupingRules.forEach((rule, index) => {
		if (rule.pattern === ".*") {
			return;
		}
		const matches = findRuleMatches(rule, entityNames);
		if (matches !== null && matches.length === 0) {
			unusedRules.push({
				index: index,
				rule: rule,
				name: rule.name,
				pattern: rule.pattern,
			});
		}
	});

	if (unusedRules.length > 0) {
		showUnusedRulesNotification(unusedRules);
	} else {
		closeUnusedRulesNotification();
	}

	return unusedRules;
}

function getOrCreateUnusedRulesNotification() {
	let notification = document.getElementById("unused-rules-notification");
	if (!notification) {
		notification = createElement("div", "unused-rules-notification");
		notification.id = "unused-rules-notification";
		const modalBody = document.querySelector("#grouping-modal .modal-body");
		const description = modalBody.querySelector(".modal-description");
		description.insertAdjacentElement("afterend", notification);
	}
	return notification;
}

function createUnusedRuleItem(item) {
	const li = createElement("li");
	li.appendChild(createElement("strong", "", item.name));
	li.appendChild(document.createTextNode(" "));
	li.appendChild(createElement("span", "rule-pattern-badge", item.pattern));
	li.appendChild(
		createIconButton(
			"btn-delete-unused",
			"Delete this rule",
			"fas fa-trash",
			"Delete",
			() => deleteRule(item.index),
		),
	);
	return li;
}

function createNotificationHeader(count) {
	const header = createElement("div", "notification-header");
	header.appendChild(createElement("i", "fas fa-info-circle"));
	header.appendChild(
		createElement("strong", "", `Unused Rules Detected (${count})`),
	);
	header.appendChild(
		createIconButton(
			"btn-close-notification",
			"",
			"fas fa-times",
			"",
			closeUnusedRulesNotification,
		),
	);
	return header;
}

function createNotificationBody(unusedRules) {
	const body = createElement("div", "notification-body");
	body.appendChild(
		createElement(
			"p",
			"",
			"These rules don't match any tables. They were kept because they might be for future use:",
		),
	);
	const list = createElement("ul", "unused-rules-list");
	unusedRules.forEach((item) => list.appendChild(createUnusedRuleItem(item)));
	body.appendChild(list);
	body.appendChild(
		createIconButton(
			"btn-remove-all-unused",
			"",
			"fas fa-trash-alt",
			"Remove All Unused Rules",
			removeAllUnusedRules,
		),
	);
	return body;
}

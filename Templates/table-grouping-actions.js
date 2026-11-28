function addNewRule() {
	tableGroupingRules.push({
		name: "New Rule",
		pattern: ".*",
		icon: "fa-database",
		color: "#3b82f6",
		enabled: true,
	});
	populateRulesUI();
	analyzeUnusedRules();
}

function deleteRule(index) {
	if (confirm(`Delete rule "${tableGroupingRules[index].name}"?`)) {
		tableGroupingRules.splice(index, 1);
		populateRulesUI();
		analyzeUnusedRules();
	}
}

function toggleRuleEnabled(index) {
	tableGroupingRules[index].enabled = !tableGroupingRules[index].enabled;
}

function updateRuleName(index, value) {
	tableGroupingRules[index].name = value;
}

function updateRulePattern(index, value) {
	tableGroupingRules[index].pattern = value;
}

function updateRuleColor(index, value) {
	tableGroupingRules[index].color = value;
}

function showTestResult(container, className, text) {
	container.replaceChildren(createElement("div", className, text));
}

function describeMatches(matches) {
	const shown = matches.slice(0, 10).join(", ");
	const extra =
		matches.length > 10 ? ` ... and ${matches.length - 10} more` : "";
	return `Matches ${matches.length} table(s): ${shown}${extra}`;
}

function testPattern(index) {
	const rule = tableGroupingRules[index];
	const matchesContainer = document.getElementById(`rule-matches-${index}`);
	const matches = findRuleMatches(rule, Object.keys(entities));

	if (matches === null) {
		showTestResult(matchesContainer, "test-result-error", "Invalid regex");
	} else if (matches.length === 0) {
		showTestResult(
			matchesContainer,
			"test-result-none",
			"No tables match this pattern",
		);
	} else {
		showTestResult(
			matchesContainer,
			"test-result-success",
			describeMatches(matches),
		);
	}
}

function resetToDefaultRules() {
	if (
		confirm(
			"Reset all rules to default settings? This will overwrite your current rules.",
		)
	) {
		tableGroupingRules = [...DEFAULT_TABLE_GROUPING_RULES];
		saveTableGroupingRulesToStorage();
		autoRemoveUnusedRules();
		populateRulesUI();
		analyzeUnusedRules();
	}
}

function saveTableGroupingRules() {
	const container = document.getElementById("rules-container");
	const orderedRules = [];

	container.querySelectorAll(".rule-item").forEach((item) => {
		const index = parseInt(item.dataset.index, 10);
		orderedRules.push(tableGroupingRules[index]);
	});

	tableGroupingRules = orderedRules;
	saveTableGroupingRulesToStorage();
	generateSchema();
	closeTableGroupingDialog();
	alert("Table grouping rules saved successfully!");
}

// Icon Picker Functions
function openIconPicker(ruleIndex) {
	currentEditingRuleIndex = ruleIndex;
	populateIconPicker();
	setModalVisibility(ICON_PICKER_IDS, "block");
}

function closeIconPicker() {
	currentEditingRuleIndex = null;
	setModalVisibility(ICON_PICKER_IDS, "none");
}

function populateIconPicker() {
	const grid = document.getElementById("icon-grid");
	grid.replaceChildren();

	AVAILABLE_ICONS.forEach((icon) => {
		const iconElement = createElement("div", "icon-item");
		iconElement.appendChild(createElement("i", String(icon)));
		iconElement.onclick = () => selectIcon(icon);
		grid.appendChild(iconElement);
	});
}

function filterIcons(searchTerm) {
	const grid = document.getElementById("icon-grid");
	const term = searchTerm.toLowerCase();

	grid.querySelectorAll(".icon-item").forEach((item) => {
		const iconClass = item.querySelector("i").className;
		item.style.display = iconClass.toLowerCase().includes(term)
			? "block"
			: "none";
	});
}

function selectIcon(iconClass) {
	if (currentEditingRuleIndex !== null) {
		tableGroupingRules[currentEditingRuleIndex].icon = iconClass;
		populateRulesUI();
		analyzeUnusedRules();
	}
	closeIconPicker();
}

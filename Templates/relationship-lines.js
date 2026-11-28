function getTableConnectionPoint(entityName, propertyName) {
	const tableGroup = findTableGroup(entityName);
	const rect = tableGroup && tableGroup.querySelector(".table-box");
	if (!rect) {
		return null;
	}

	const x = parseFloat(rect.getAttribute("x"));
	const y = parseFloat(rect.getAttribute("y"));
	const width = parseFloat(rect.getAttribute("width"));
	const height = parseFloat(rect.getAttribute("height"));
	const centerY = y + height / 2;

	return {
		x: x,
		y: findPropertyConnectionPoint(tableGroup, propertyName, centerY),
		width: width,
		centerX: x + width / 2,
		centerY: centerY,
		leftEdge: x,
		rightEdge: x + width,
	};
}

function findPropertyConnectionPoint(tableGroup, propertyName, fallbackY) {
	const propertyText = Array.from(
		tableGroup.querySelectorAll(".property-text"),
	).find((element) => element.textContent === propertyName);
	if (propertyText) {
		// Property icons are drawn at y-12, which is the centre of the row
		return parseFloat(propertyText.getAttribute("y")) - 12;
	}

	// An Id that is not shown is inherited, so use the header centre
	const headerRect = propertyName === "Id" && tableGroup.querySelector(".table-header");
	if (headerRect) {
		const headerY = parseFloat(headerRect.getAttribute("y"));
		return headerY + parseFloat(headerRect.getAttribute("height")) / 2;
	}

	return fallbackY;
}

function copyHighlightState(line, notations) {
	const stateClass = ["highlighted", "dimmed"].find((name) =>
		line.classList.contains(name),
	);
	if (stateClass) {
		notations.forEach((notation) => notation.classList.add(stateClass));
	}
}

function redrawRelationshipLine(line) {
	const from = line.getAttribute("data-from");
	const to = line.getAttribute("data-to");
	const propertyName = line.getAttribute("data-property");
	const isSelfReferential =
		line.getAttribute("data-self-referential") === "true" || from === to;

	const fromInfo = getTableConnectionPoint(from, propertyName);
	const toInfo = getTableConnectionPoint(to, "Id");
	if (!fromInfo || !toInfo) {
		return;
	}

	const relationship = analyzeRelationshipCardinality(from, to, propertyName);
	const route = computeRelationshipRoute(fromInfo, toInfo, isSelfReferential);
	line.setAttribute("d", route.pathData);

	const svg = document.getElementById("schema-svg");
	const notations = drawRouteNotations(svg, route, relationship, from, to, propertyName);
	copyHighlightState(line, notations);
}

function applyLineVisibility(line) {
	line.classList.remove("highlighted", "dimmed", "hidden");

	if (!showRelationships) {
		line.style.display = "none";
		return;
	}

	line.style.display = "block";
	if (showOnlySelectedRelations && selectedTable) {
		const involvesSelection =
			line.getAttribute("data-from") === selectedTable ||
			line.getAttribute("data-to") === selectedTable;
		line.classList.add(involvesSelection ? "highlighted" : "dimmed");
	}
}

function applyNotationVisibility(notation) {
	if (!showRelationships) {
		notation.style.display = "none";
		return;
	}

	notation.style.display = "block";
	notation.classList.remove("highlighted", "dimmed");
	if (showOnlySelectedRelations && selectedTable) {
		const involvesSelection =
			notation.getAttribute("data-from") === selectedTable ||
			notation.getAttribute("data-to") === selectedTable;
		notation.classList.add(involvesSelection ? "highlighted" : "dimmed");
	}
}

function updateRelationships() {
	document
		.querySelectorAll(".crows-foot-notation")
		.forEach((notation) => notation.remove());

	document.querySelectorAll(".relationship-line").forEach((line) => {
		redrawRelationshipLine(line);
		applyLineVisibility(line);
	});

	document
		.querySelectorAll(".crows-foot-notation")
		.forEach(applyNotationVisibility);
}

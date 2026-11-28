function findNavigationPartner(prop, visibleProperties, processed) {
	if (!prop.isForeignKey || !showNavigationProperties) return null;
	const navPropName = prop.name.replace(/Id$/, "");
	return (
		visibleProperties.find(
			(p) =>
				p.name === navPropName &&
				isNavigationProperty(p) &&
				!processed.has(p.name),
		) || null
	);
}

function groupPropertiesWithNavigation(visibleProperties, allProperties) {
	const grouped = [];
	const processed = new Set();

	visibleProperties.forEach((prop) => {
		if (processed.has(prop.name)) return;

		const navProp = findNavigationPartner(prop, visibleProperties, processed);
		if (navProp) {
			grouped.push({ type: "group", properties: [prop, navProp] });
			processed.add(navProp.name);
		} else {
			grouped.push({ type: "single", property: prop });
		}
		processed.add(prop.name);
	});

	return grouped;
}

// Build the type text shown in the type column. Navigation collection wrappers are stripped,
// and scalar columns with a max length get a SQL-style "(n)" suffix, e.g. "string(255)".
function getDisplayType(property) {
	const displayType = property.type;

	if (isNavigationProperty(property)) {
		return displayType
			.replace(/^ICollection<(.+)>$/, "$1")
			.replace(/^List<(.+)>$/, "$1");
	}

	if (property.maxLength && property.maxLength > 0) {
		// The length goes before any nullable marker: "string?" -> "string(255)?"
		const isNullable = displayType.endsWith("?");
		const base = isNullable ? displayType.slice(0, -1) : displayType;
		return `${base}(${property.maxLength})${isNullable ? "?" : ""}`;
	}

	return displayType;
}

function isNavigationProperty(property) {
	if (NAVIGATION_PATTERNS.some((pattern) => pattern.test(property.type))) {
		return true;
	}

	// Many-to-one references: the type names an entity we know about
	const cleanType = property.type.replace(/\?$/, "");
	if (typeof entities !== "undefined" && entities[cleanType]) {
		return true;
	}

	return false;
}

function navigateToEntity(typeName) {
	const cleanTypeName = typeName
		.replace(/\?$/, "")
		.replace(/ICollection<(.+)>/, "$1")
		.replace(/List<(.+)>/, "$1");

	const targetTable = Array.from(
		document.querySelectorAll("[data-entity]"),
	).find((element) => element.getAttribute("data-entity") === cleanTypeName);
	if (!targetTable) return;

	selectTable(cleanTypeName);

	const rect = targetTable.querySelector(".table-box");
	const targetX = parseFloat(rect.getAttribute("x"));
	const targetY = parseFloat(rect.getAttribute("y"));
	const targetWidth = parseFloat(rect.getAttribute("width"));
	const targetHeight = parseFloat(rect.getAttribute("height"));

	svgViewBox.x = targetX - svgViewBox.width / 2 + targetWidth / 2;
	svgViewBox.y = targetY - svgViewBox.height / 2 + targetHeight / 2;
	updateViewBox();
}

// Table generation and rendering
const TABLE_METRICS = {
	rowHeight: 55,
	headerHeight: 88,
	inheritanceHeight: 50,
	padding: 30,
	minWidth: 1000,
	iconWidth: 60,
	typeIconSpace: 50,
	spacingBuffer: 100,
	tableIconSpace: 40,
	collapsedRowLimit: 15,
	maxTitleFontSize: 80,
	minTitleFontSize: 32,
};

function createTextElement(attributes, className, text) {
	const element = createSvgElement("text", attributes, className);
	if (text !== undefined) {
		element.textContent = text;
	}
	return element;
}

function appendTitleTooltip(element, comment) {
	if (comment) {
		const title = createSvgElement("title", {});
		title.textContent = comment;
		element.appendChild(title);
	}
}

function collectGroupedProperties(entity) {
	const inheritedProps = showInheritedProperties
		? entity.inheritedProperties || []
		: [];
	const allProperties = [
		...inheritedProps.map((p) => ({ ...p, isInherited: true })),
		...(entity.properties || []).map((p) => ({ ...p, isInherited: false })),
	];

	const sortedProperties = sortProperties(allProperties);
	const visibleProperties = showNavigationProperties
		? sortedProperties
		: sortedProperties.filter((p) => !isNavigationProperty(p));

	return groupPropertiesWithNavigation(visibleProperties, sortedProperties);
}

function flattenGroupedProperties(groupedProperties) {
	return groupedProperties.flatMap((item) =>
		item.type === "group" ? item.properties : [item.property],
	);
}

function computeTableWidth(maxNameLength, maxTypeLength) {
	const m = TABLE_METRICS;
	const nameColumnWidth = Math.max(200, maxNameLength * 18);
	const typeColumnWidth = Math.max(150, maxTypeLength * 15);

	return Math.max(
		m.minWidth,
		m.iconWidth +
			nameColumnWidth +
			typeColumnWidth +
			m.typeIconSpace +
			m.spacingBuffer +
			m.padding * 2,
	);
}

function calculateTableWidth(entity, displayedProperties) {
	const maxNameLength = Math.max(
		entity.type.length,
		...displayedProperties.map((p) => p.name.length),
	);
	// Includes any "(maxLength)" suffix
	const maxTypeLength = Math.max(
		8,
		...displayedProperties.map((p) => getDisplayType(p).length),
	);
	return computeTableWidth(maxNameLength, maxTypeLength);
}

function calculateTableLayout(entity) {
	const m = TABLE_METRICS;
	const groupedProperties = collectGroupedProperties(entity);
	const displayedProperties = flattenGroupedProperties(groupedProperties);
	const totalDisplayRows = displayedProperties.length;

	const inheritanceHeight =
		entity.baseType && showInheritedProperties ? m.inheritanceHeight : 0;
	const maxVisibleRows = fullHeightMode
		? totalDisplayRows
		: Math.min(totalDisplayRows, m.collapsedRowLimit);

	return {
		matchingRule: getMatchingRule(entity.type),
		totalDisplayRows,
		maxVisibleRows,
		inheritanceHeight,
		tableWidth: calculateTableWidth(entity, displayedProperties),
		tableHeight:
			m.headerHeight +
			inheritanceHeight +
			maxVisibleRows * m.rowHeight +
			m.padding,
		propertiesToShow: getPropertiesToShow(groupedProperties, maxVisibleRows),
	};
}

function appendSectionDivider(tableGroup, x, currentY, tableWidth) {
	tableGroup.appendChild(
		createSvgElement(
			"line",
			{
				x1: x + 10,
				y1: currentY - 5,
				x2: x + tableWidth - 10,
				y2: currentY - 5,
			},
			"section-divider",
		),
	);
}

function appendGroupBackground(tableGroup, item, x, currentY, tableWidth) {
	const rowHeight = TABLE_METRICS.rowHeight;
	const groupRect = createSvgElement(
		"rect",
		{
			x: x + 5,
			y: currentY - 10,
			width: tableWidth - 10,
			height: item.properties.length * rowHeight + 10,
		},
		"property-group",
	);
	if (item.properties[0].isInherited) {
		groupRect.classList.add("inherited-section");
	}
	tableGroup.appendChild(groupRect);

	const isForeignKeyGroup =
		item.properties.length === 2 &&
		item.properties[0].isForeignKey &&
		isNavigationProperty(item.properties[1]);
	if (isForeignKeyGroup) {
		tableGroup.appendChild(
			createSvgElement(
				"line",
				{
					x1: x + 25,
					y1: currentY + 10,
					x2: x + 25,
					y2: currentY + rowHeight + 10,
				},
				"fk-nav-connector",
			),
		);
	}
}

// Property group backgrounds and section dividers sit below the text
function appendPropertyBackgrounds(tableGroup, layout, x, y) {
	const m = TABLE_METRICS;
	let currentY = y + m.headerHeight + layout.inheritanceHeight;
	let lastPropertyWasInherited = false;

	layout.propertiesToShow.forEach((item) => {
		const properties = item.type === "group" ? item.properties : [item.property];

		if (lastPropertyWasInherited && !properties[0].isInherited) {
			appendSectionDivider(tableGroup, x, currentY, layout.tableWidth);
		}
		if (item.type === "group") {
			appendGroupBackground(tableGroup, item, x, currentY, layout.tableWidth);
		}

		currentY += properties.length * m.rowHeight;
		lastPropertyWasInherited = properties[properties.length - 1].isInherited;
	});
}

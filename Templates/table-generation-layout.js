// Estimated width is roughly 0.6 * fontSize * characters for Segoe UI Bold
function calculateTitleFontSize(characterCount, availableWidth) {
	let fontSize = TABLE_METRICS.maxTitleFontSize;
	while (
		fontSize > TABLE_METRICS.minTitleFontSize &&
		0.6 * fontSize * characterCount > availableWidth
	) {
		fontSize -= 2;
	}
	return fontSize;
}

function appendHeader(tableGroup, entity, layout, x, y) {
	const m = TABLE_METRICS;
	const rule = layout.matchingRule;

	const headerRect = createSvgElement(
		"rect",
		{ x, y, width: layout.tableWidth, height: m.headerHeight },
		"table-header",
	);
	if (rule) {
		headerRect.style.fill = rule.color;
	}
	tableGroup.appendChild(headerRect);

	const titleText = createTextElement(
		{
			x: x + layout.tableWidth / 2,
			y: y + m.headerHeight / 2 + 5,
			"text-anchor": "middle",
			"dominant-baseline": "middle",
		},
		"table-title",
		entity.type,
	);
	appendTitleTooltip(titleText, entity.comment);

	const availableWidth =
		layout.tableWidth - m.padding * 2 - (rule && rule.icon ? m.tableIconSpace : 0);
	const fontSize = calculateTitleFontSize(entity.type.length, availableWidth);
	titleText.style.fontSize = `${fontSize}px`;
	tableGroup.appendChild(titleText);

	if (entity.baseType && showInheritedProperties) {
		tableGroup.appendChild(
			createTextElement(
				{
					x: x + layout.tableWidth / 2,
					y: y + m.headerHeight + 35,
					"text-anchor": "middle",
				},
				"inheritance-text",
				"inherits from " + entity.baseType,
			),
		);
	}
}

// Property text is added last so it appears on top of the backgrounds
function appendPropertyRows(tableGroup, layout, x, y, entityType) {
	const m = TABLE_METRICS;
	let currentY = y + m.headerHeight + layout.inheritanceHeight;

	layout.propertiesToShow.forEach((item) => {
		const properties = item.type === "group" ? item.properties : [item.property];
		const context = {
			x,
			tableWidth: layout.tableWidth,
			entityName: entityType,
		};

		properties.forEach((property, index) => {
			renderProperty(tableGroup, property, {
				...context,
				propY: currentY + index * m.rowHeight + 40,
			});
		});
		currentY += properties.length * m.rowHeight;
	});

	return currentY;
}

function appendEllipsis(tableGroup, layout, x, currentY) {
	if (fullHeightMode || layout.totalDisplayRows <= layout.maxVisibleRows) return;

	const ellipsisText = createTextElement(
		{ x: x + layout.tableWidth / 2, y: currentY + 15, "text-anchor": "middle" },
		"property-text",
		"... (+" + (layout.totalDisplayRows - layout.maxVisibleRows) + " more)",
	);
	ellipsisText.style.fontSize = "28px";
	ellipsisText.style.fill = "#9ca3af";
	tableGroup.appendChild(ellipsisText);
}

// The selection overlay is created last (hidden) so it renders on top
function appendSelectionOverlay(tableGroup, entity, layout, x, y) {
	const overlay = createSvgElement(
		"rect",
		{
			x,
			y,
			width: layout.tableWidth,
			height: layout.tableHeight,
			"data-entity": entity.type,
		},
		"selection-overlay",
	);
	overlay.style.display = "none";
	tableGroup.appendChild(overlay);
}

function createTableGroup(entity, layout, x, y) {
	const tableGroup = createSvgElement(
		"g",
		{ "data-entity": entity.type },
		"table-group",
	);

	const tableRect = createSvgElement(
		"rect",
		{ x, y, width: layout.tableWidth, height: layout.tableHeight },
		"table-box",
	);
	if (layout.matchingRule) {
		// The "10" suffix gives the background 10% opacity
		tableRect.style.fill = layout.matchingRule.color + "10";
		tableRect.style.stroke = layout.matchingRule.color;
	}
	tableGroup.appendChild(tableRect);
	return tableGroup;
}

function generateTable(svg, entity, x, y) {
	const layout = calculateTableLayout(entity);
	const tableGroup = createTableGroup(entity, layout, x, y);

	appendPropertyBackgrounds(tableGroup, layout, x, y);
	appendHeader(tableGroup, entity, layout, x, y);
	const endY = appendPropertyRows(tableGroup, layout, x, y, entity.type);
	appendEllipsis(tableGroup, layout, x, endY);
	appendSelectionOverlay(tableGroup, entity, layout, x, y);

	setupTableInteraction(tableGroup, entity.type);
	svg.appendChild(tableGroup);
}

function getPropertiesToShow(groupedProperties, maxVisibleRows) {
	const result = [];
	let currentRowCount = 0;

	for (const item of groupedProperties) {
		const size = item.type === "group" ? item.properties.length : 1;
		const remainingRows = maxVisibleRows - currentRowCount;
		if (remainingRows <= 0) break;

		if (size <= remainingRows) {
			result.push(item);
			currentRowCount += size;
		} else {
			// Only a group can be partly shown
			result.push({
				type: "group",
				properties: item.properties.slice(0, remainingRows),
			});
			break;
		}
	}

	return result;
}

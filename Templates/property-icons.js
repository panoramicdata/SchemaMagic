function createSvgElement(name, attributes, className) {
	const element = document.createElementNS(SVG_NAMESPACE, name);
	Object.entries(attributes).forEach(([key, value]) => {
		element.setAttribute(key, value);
	});
	if (className) {
		element.classList.add(className);
	}
	return element;
}

function createCenteredText(centerX, textY, fillColor, text) {
	const element = createSvgElement(
		"text",
		{
			x: centerX,
			y: textY,
			"text-anchor": "middle",
			"dominant-baseline": "central",
			fill: fillColor,
		},
		"type-icon-symbol-large",
	);
	element.textContent = text;
	return element;
}

// Property-level icons (PK, FK, N, INH) are drawn on a coloured circle
function createLevelIcon(iconType, centerX, textY, radius) {
	const circle = createSvgElement(
		"circle",
		{ cx: centerX, cy: textY, r: radius },
		"property-icon-circle",
	);
	circle.classList.add(PROPERTY_LEVEL_ICON_CLASSES[iconType]);

	const text = createSvgElement(
		"text",
		{
			x: centerX,
			y: textY,
			"text-anchor": "middle",
			"dominant-baseline": "central",
		},
		"property-icon-text",
	);
	text.textContent = iconType;
	return [circle, text];
}

function createDateTimeIcon(centerX, textY, strokeColor) {
	const calendar = createSvgElement(
		"rect",
		{
			x: centerX - 10,
			y: textY - 8,
			width: "20",
			height: "16",
			fill: "none",
			stroke: strokeColor,
			"stroke-width": "2",
		},
		"type-icon-shape-large",
	);
	const line = createSvgElement(
		"line",
		{
			x1: centerX - 8,
			y1: textY - 2,
			x2: centerX + 8,
			y2: textY - 2,
			stroke: strokeColor,
			"stroke-width": "2",
		},
		"type-icon-shape-large",
	);
	return [calendar, line];
}

function createPolygonIcon(points, attributes) {
	return createSvgElement(
		"polygon",
		{ points: points, ...attributes },
		"type-icon-shape-large",
	);
}

function createShapeIcon(type, centerX, textY, fillColor, strokeColor) {
	switch (type) {
		case "Guid":
			return [
				createSvgElement(
					"rect",
					{
						x: centerX - 8,
						y: textY - 8,
						width: "16",
						height: "16",
						fill: fillColor,
						stroke: strokeColor,
					},
					"type-icon-shape-large",
				),
			];
		case "DateTime":
			return createDateTimeIcon(centerX, textY, strokeColor);
		case "Enum":
			return [
				createPolygonIcon(
					`${centerX},${textY - 8} ${centerX + 8},${textY} ${centerX},${textY + 8} ${centerX - 8},${textY}`,
					{ fill: fillColor, stroke: strokeColor },
				),
			];
		default:
			// Navigation arrow
			return [
				createPolygonIcon(
					`${centerX - 8},${textY - 6} ${centerX + 6},${textY} ${centerX - 8},${textY + 6} ${centerX - 5},${textY + 3} ${centerX + 3},${textY} ${centerX - 5},${textY - 3}`,
					{ fill: "#059669" },
				),
			];
	}
}

// Type icons have no circle and use a larger size
function createTypeIcon(iconInfo, centerX, textY) {
	const { iconType: type, isNullable } = iconInfo;
	const color = isNullable ? "#9ca3af" : "#4b5563";

	if (["Guid", "DateTime", "Enum", "Navigation"].includes(type)) {
		return createShapeIcon(type, centerX, textY, color, color);
	}
	return [createCenteredText(centerX, textY, color, TYPE_SYMBOLS[type] ?? "?")];
}

function createPropertyIcon(iconType, x, y) {
	const iconSize = 30;
	const centerX = x + iconSize / 2 + 10;
	const textY = y - 12;

	if (PROPERTY_LEVEL_ICON_CLASSES[iconType]) {
		return createLevelIcon(iconType, centerX, textY, iconSize / 2);
	}
	if (typeof iconType === "object" && iconType && iconType.iconType) {
		return createTypeIcon(iconType, centerX, textY);
	}
	return [];
}

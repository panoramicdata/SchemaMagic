function makeClickable(element, resolveTarget) {
	element.style.cursor = "pointer";
	element.addEventListener("click", () => {
		const target = resolveTarget();
		if (target) {
			navigateToEntity(target);
		}
	});
}

function renderLevelIcons(tableGroup, property, context, propertyIcon) {
	createPropertyIcon(propertyIcon, context.x + 10, context.propY).forEach(
		(element) => {
			tableGroup.appendChild(element);

			if (propertyIcon === "FK" && property.isForeignKey) {
				makeClickable(element, () =>
					getNavigationTargetType(property.name, context.entityName),
				);
			}
			if (propertyIcon === "N" && isNavigationProperty(property)) {
				makeClickable(element, () => property.type);
			}
		},
	);
}

function applyPropertyNameStyle(propText, property, entityName) {
	if (property.isInherited) {
		propText.classList.add("property-inherited");
	} else if (property.isKey) {
		propText.classList.add("property-key");
	} else if (property.isForeignKey) {
		propText.classList.add("property-foreign-key");
		makeClickable(propText, () =>
			getNavigationTargetType(property.name, entityName),
		);
	} else if (isNavigationProperty(property)) {
		propText.classList.add("property-navigation");
		makeClickable(propText, () => property.type);
	}
}

// SVG does not support text-decoration properly, so navigation names get a drawn underline
function appendNavigationUnderline(tableGroup, property, nameX, propY) {
	const underline = createSvgElement(
		"line",
		{
			x1: nameX,
			y1: propY + 5,
			x2: nameX + property.name.length * 19,
			y2: propY + 5,
			stroke: "#059669",
			"stroke-width": "2.5",
		},
		"navigation-underline",
	);
	makeClickable(underline, () => property.type);
	tableGroup.appendChild(underline);
}

function renderPropertyName(tableGroup, property, context) {
	const nameX = context.x + TABLE_METRICS.iconWidth + 10;
	const propText = createTextElement(
		{ x: nameX, y: context.propY },
		"property-text",
		property.name,
	);
	applyPropertyNameStyle(propText, property, context.entityName);
	appendTitleTooltip(propText, property.comment);
	tableGroup.appendChild(propText);

	if (isNavigationProperty(property)) {
		appendNavigationUnderline(tableGroup, property, nameX, context.propY);
	}
}

function renderPropertyType(tableGroup, property, context) {
	const padding = TABLE_METRICS.padding;
	const isNavigation = isNavigationProperty(property);
	// Navigation properties always show the navigation arrow icon
	const typeIcon = isNavigation
		? { iconType: "Navigation", isNullable: property.type.endsWith("?") }
		: getTypeIcon(property.type);

	const typeText = createTextElement(
		{
			x: context.x + context.tableWidth - padding - 50,
			y: context.propY,
			"text-anchor": "end",
		},
		"property-text",
		getDisplayType(property),
	);
	typeText.classList.add("property-type", getTypeColorClass(property.type));

	if (property.maxLength && property.maxLength > 0 && !isNavigation) {
		appendTitleTooltip(typeText, `Maximum length: ${property.maxLength}`);
	}
	tableGroup.appendChild(typeText);

	createPropertyIcon(
		typeIcon,
		context.x + context.tableWidth - padding - 40,
		context.propY,
	).forEach((element) => {
		tableGroup.appendChild(element);
		if (isNavigation) {
			makeClickable(element, () => property.type);
		}
	});
}

function renderProperty(tableGroup, property, context) {
	const propertyIcon = getPropertyLevelIcon(property);
	if (propertyIcon) {
		renderLevelIcons(tableGroup, property, context, propertyIcon);
	}

	renderPropertyName(tableGroup, property, context);
	renderPropertyType(tableGroup, property, context);
}

// Navigation target type for a foreign key property
function getNavigationTargetType(fkPropertyName, entityName) {
	const navPropName = fkPropertyName.replace(/Id$/, "");

	const entityData = entities[entityName];
	if (entityData) {
		const allProps = [
			...(entityData.properties || []),
			...(entityData.inheritedProperties || []),
		];
		const navProp = allProps.find(
			(p) => p.name === navPropName && isNavigationProperty(p),
		);
		if (navProp) {
			return navProp.type;
		}
	}

	// Assume the naming convention when no navigation property is found
	return navPropName + "Model";
}

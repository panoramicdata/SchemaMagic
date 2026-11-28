function createCrowsFootRelationshipLine(svg, fromEntityName, toEntityName, propertyName) {
	const relationship = analyzeRelationshipCardinality(
		fromEntityName,
		toEntityName,
		propertyName,
	);

	const fromInfo = getTableConnectionPoint(fromEntityName, propertyName);
	const toInfo = getTableConnectionPoint(toEntityName, "Id");
	if (!fromInfo || !toInfo) {
		return;
	}

	const isSelfReferential = fromEntityName === toEntityName;
	const route = computeRelationshipRoute(fromInfo, toInfo, isSelfReferential);

	const line = createSvgElement(
		"path",
		{
			d: route.pathData,
			"data-relationship-type": relationship.type,
			"data-self-referential": isSelfReferential ? "true" : "false",
		},
		"relationship-line",
	);
	tagRelationshipElement(line, fromEntityName, toEntityName, propertyName);
	insertBehindTables(svg, line);

	drawRouteNotations(svg, route, relationship, fromEntityName, toEntityName, propertyName);
}

function createOptionalCircle() {
	return createSvgElement("circle", {
		cx: CIRCLE_OFFSET,
		cy: "0",
		r: CIRCLE_RADIUS,
		stroke: NOTATION_COLOR,
		"stroke-width": NOTATION_STROKE_WIDTH,
		fill: "white",
	});
}

function createManySymbol() {
	// A ">" shape pointing away from the table
	return createSvgElement("path", {
		d: `M 0,${-CROW_SIZE} L ${CROW_SIZE},0 L 0,${CROW_SIZE}`,
		stroke: NOTATION_COLOR,
		"stroke-width": NOTATION_STROKE_WIDTH,
		fill: "none",
		"stroke-linejoin": "miter",
	});
}

function createOneSymbol() {
	return createSvgElement("line", {
		x1: CROW_SIZE,
		y1: -CROW_SIZE,
		x2: CROW_SIZE,
		y2: CROW_SIZE,
		stroke: NOTATION_COLOR,
		"stroke-width": NOTATION_STROKE_WIDTH,
	});
}

// The from side (FK table) is the many side; the to side (PK table) is the one side
function drawCrowsFootNotation(svg, x, y, direction, relationship, isFromSide) {
	const isOptional = isFromSide ? relationship.fromOptional : relationship.toOptional;
	const angle = NOTATION_ANGLES[direction] ?? 0;

	const group = createSvgElement(
		"g",
		{ transform: `translate(${x}, ${y}) rotate(${angle})` },
		"crows-foot-notation",
	);

	if (isOptional) {
		group.appendChild(createOptionalCircle());
	}
	group.appendChild(isFromSide ? createManySymbol() : createOneSymbol());

	insertBehindTables(svg, group);
	return group;
}

function collectEntityProperties(entity) {
	return [...(entity.properties || []), ...(entity.inheritedProperties || [])];
}

function findCollectionNavProperty(toProps, fromEntityName) {
	const pluralName = fromEntityName.replace(/Model$/, "").toLowerCase() + "s";
	return toProps.find(
		(p) =>
			p.type.includes(`ICollection<${fromEntityName}>`) ||
			p.type.includes(`List<${fromEntityName}>`) ||
			p.name.toLowerCase().includes(pluralName),
	);
}

function findSourceNavProperty(fromProps, toEntityName) {
	const navName = toEntityName.replace(/Model$/, "");
	return fromProps.find(
		(p) =>
			p.type === toEntityName ||
			p.type === `${toEntityName}?` ||
			p.name === navName,
	);
}

// PropertyInfo has no nullable flag, so nullability is read from the type string
function isNullableProperty(property) {
	return Boolean(property && property.type.includes("?"));
}

function analyzeRelationshipCardinality(fromEntityName, toEntityName, propertyName) {
	const fromEntity = entities[fromEntityName];
	const toEntity = entities[toEntityName];

	if (!fromEntity || !toEntity) {
		return { type: "1:N", fromOptional: false, toOptional: false };
	}

	const fromProps = collectEntityProperties(fromEntity);
	const fkNullable = isNullableProperty(fromProps.find((p) => p.name === propertyName));
	const collectionNavProp = findCollectionNavProperty(
		collectEntityProperties(toEntity),
		fromEntityName,
	);
	const sourceNavProp = findSourceNavProperty(fromProps, toEntityName);
	const eitherNullable = fkNullable || isNullableProperty(sourceNavProp);

	let type = "1:N";
	let toOptional = fkNullable;
	if (sourceNavProp && collectionNavProp) {
		toOptional = eitherNullable;
	} else if (sourceNavProp) {
		// No collection on the target: one-to-one or one-to-zero-or-one
		type = eitherNullable ? "1:0..1" : "1:1";
		toOptional = eitherNullable;
	}

	return { type, fromOptional: fkNullable, toOptional };
}

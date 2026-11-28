// Property utilities and grouping
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const INT_TYPES = ["int", "long", "short", "byte"];
const DOUBLE_TYPES = ["double", "float", "decimal"];
const DATETIME_TYPES = ["DateTime", "DateTimeOffset", "TimeSpan"];
const COLLECTION_PREFIXES = ["ICollection", "List", "IList"];
const KNOWN_SCALAR_TYPES = [
	"string",
	"bool",
	"Guid",
	"JsonDocument",
	...INT_TYPES,
	...DOUBLE_TYPES,
	...DATETIME_TYPES,
];

// Ordered: the first matching rule decides the kind of a (non-nullable) type name
const TYPE_RULES = [
	["string", (t) => t === "string"],
	["int", (t) => INT_TYPES.includes(t)],
	["double", (t) => DOUBLE_TYPES.includes(t)],
	["bool", (t) => t === "bool"],
	["Guid", (t) => t === "Guid"],
	["DateTime", (t) => DATETIME_TYPES.includes(t)],
	["Collection", (t) => COLLECTION_PREFIXES.some((p) => t.startsWith(p))],
	["JsonDocument", (t) => t === "JsonDocument"],
	["Navigation", (t) => t.includes("Model") || t.includes("Entity")],
	["Enum", (t) => !t.includes("<") && !KNOWN_SCALAR_TYPES.includes(t)],
];

const TYPE_COLOR_CLASSES = {
	string: "property-type-string",
	int: "property-type-int",
	double: "property-type-double",
	bool: "property-type-bool",
	Guid: "property-type-guid",
	DateTime: "property-type-datetime",
	Collection: "property-type-collection",
	JsonDocument: "property-type-jsondocument",
	Navigation: "property-type-navigation",
	Enum: "property-type-enum",
	unknown: "property-type-unknown",
};

const TYPE_SYMBOLS = {
	string: "a",
	int: "#",
	double: ".",
	bool: "✓",
	JsonDocument: "{}",
	Collection: "[]",
	unknown: "?",
};

const PROPERTY_LEVEL_ICON_CLASSES = {
	PK: "icon-pk",
	FK: "icon-fk",
	N: "icon-nav",
	INH: "icon-inh",
};

const NAVIGATION_PATTERNS = [
	/^ICollection</,
	/^List</,
	/^IList</,
	/^HashSet</,
	/^ISet</,
	/Model$/,
	/Entity$/,
];

function getPropertyIcon(property) {
	return getPropertyLevelIcon(property);
}

function getPropertyLevelIcon(property) {
	// Primary keys ALWAYS show PK, even if inherited
	if (property.isKey) return "PK";
	if (property.isInherited) return "INH";
	if (property.isForeignKey) return "FK";
	if (isNavigationProperty(property)) return "N";
	return null;
}

function classifyType(type) {
	const cleanType = type.replace(/\?$/, "");
	const rule = TYPE_RULES.find(([, matches]) => matches(cleanType));
	return rule ? rule[0] : "unknown";
}

function getTypeIcon(type) {
	return { iconType: classifyType(type), isNullable: type.endsWith("?") };
}

function getTypeColorClass(type) {
	return TYPE_COLOR_CLASSES[classifyType(type)];
}

function compareProperties(a, b) {
	// Id first, then inherited before regular, then alphabetical
	const aIsId = a.name.toLowerCase() === "id";
	const bIsId = b.name.toLowerCase() === "id";
	if (aIsId !== bIsId) return aIsId ? -1 : 1;
	if (Boolean(a.isInherited) !== Boolean(b.isInherited)) {
		return a.isInherited ? -1 : 1;
	}
	return a.name.localeCompare(b.name);
}

function sortProperties(properties) {
	return properties.sort(compareProperties);
}

import { stringify } from 'yaml';
import { loadFixtureFiles, type Files } from './helpers';

// A small, valid set of FAIR level files (three stages, one domain) laid out like content/levels/.
// It is added on top of the minimal content fixture, whose tools are f-uji, fair-enough,
// fair-catalogue and fairsfair-metrics.

export const LEVELS = 'content/levels/levels.yaml';
export const RIVER = 'content/levels/river/domain.yaml';
export const stageFile = (stage: string, path: string, domain = 'river') =>
	`content/levels/${domain}/${stage}/${path}`;

const caption = (en: string, es: string) => ({ en, es });

const levelsYaml = {
	effort: {
		low: caption('Low', 'Bajo'),
		medium: caption('Medium', 'Medio'),
		high: caption('High', 'Alto')
	},
	stages: [
		{
			percent: 0,
			name: caption('Raw', 'Sin tratar'),
			summary: caption('A bare table.', 'Una tabla sin más.')
		},
		{
			percent: 50,
			name: caption('Documented', 'Documentado'),
			summary: caption('A table with a README.', 'Una tabla con un README.')
		},
		{
			percent: 100,
			name: caption('Comprehensive', 'Completo'),
			summary: caption('Machine-readable metadata.', 'Metadatos legibles por máquina.')
		}
	]
};

const riverYaml = {
	id: 'river',
	name: caption('River temperature', 'Temperatura de un río'),
	description: caption(
		'Synthetic water temperature readings.',
		'Lecturas sintéticas de temperatura.'
	),
	stages: {
		p00: {
			files: [{ path: 'data.csv', kind: 'data', caption: caption('Raw table', 'Tabla sin tratar') }]
		},
		p50: {
			files: [
				{
					path: 'river_temperature.csv',
					kind: 'data',
					replaces: 'data.csv',
					caption: caption('Table with a clear name', 'Tabla con un nombre claro')
				},
				{ path: 'README.md', kind: 'readme', caption: caption('README', 'README') }
			],
			changes: [
				{
					text: caption('Rename the file and add a README', 'Cambiar el nombre y añadir un README'),
					effort: 'low',
					work: caption('About an hour.', 'Alrededor de una hora.'),
					tools: ['f-uji'],
					files: ['river_temperature.csv', 'README.md']
				}
			]
		},
		p100: {
			files: [
				{
					path: 'river_temperature.csv',
					kind: 'data',
					caption: caption('Table with a clear name', 'Tabla con un nombre claro')
				},
				{ path: 'README.md', kind: 'readme', caption: caption('README', 'README') },
				{
					path: 'metadata.json',
					kind: 'metadata',
					caption: caption('Machine-readable metadata', 'Metadatos legibles por máquina')
				}
			],
			changes: [
				{
					text: caption('Add machine-readable metadata', 'Añadir metadatos legibles por máquina'),
					effort: 'high',
					work: caption('Several days.', 'Varios días.'),
					tools: ['fair-enough'],
					files: ['metadata.json']
				}
			]
		}
	}
};

const textFiles: Record<string, string> = {
	[stageFile('p00', 'data.csv')]: 't1,t2\n1,10.5\n2,11.0\n',
	[stageFile('p50', 'river_temperature.csv')]: 'day,water_temp_c\n1,10.5\n2,11.0\n',
	[stageFile('p50', 'README.md')]: '# River temperature\n\nSynthetic readings.\n',
	[stageFile('p100', 'river_temperature.csv')]: 'day,water_temp_c\n1,10.5\n2,11.0\n',
	[stageFile('p100', 'README.md')]: '# River temperature\n\nSynthetic readings, CC-BY-4.0.\n',
	[stageFile('p100', 'metadata.json')]:
		'{\n  "title": "River temperature",\n  "identifier": "10.5072/workshop.river",\n  "identifier_note": "FAKE DOI for the workshop, does not resolve"\n}\n'
};

/** The content fixture plus the level files above. */
export function levelFiles(): Files {
	return {
		...loadFixtureFiles(),
		[LEVELS]: stringify(levelsYaml),
		[RIVER]: stringify(riverYaml),
		...textFiles
	};
}

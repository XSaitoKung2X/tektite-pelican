<?php

namespace Novaplex\Tektite;

use Filament\Support\Colors\Color;

/** The settings an administrator chose, checked, because they end up in the page's styles. */
final readonly class Look
{
    public const Light = '#a8d4f5';

    public const Motifs = ['nova', 'folds', 'calm'];

    public const Sidebars = ['left', 'right'];

    public const Densities = ['comfortable', 'compact'];

    /** Settings from 0 to 100, with their defaults. */
    public const Levels = ['frost' => 50, 'bend' => 70, 'tint' => 40, 'glow' => 50, 'corners' => 50];

    /** @param  array<string, int>  $levels */
    private function __construct(
        public string $light,
        public string $motif,
        public array $levels,
        public bool $motion,
        public string $sidebar,
        public string $density,
    ) {}

    /** @param  array<string, mixed>  $values */
    public static function from(array $values): self
    {
        $light = strtolower((string) ($values['light'] ?? ''));
        $oneOf = fn (string $key, array $options): string => in_array($values[$key] ?? null, $options, true) ? $values[$key] : $options[0];
        $level = fn (string $key, int $default): int => is_numeric($values[$key] ?? null) ? (int) round(max(0, min(100, $values[$key]))) : $default;

        return new self(
            light: preg_match('/^#[0-9a-f]{6}$/D', $light) === 1 ? $light : self::Light,
            motif: $oneOf('motif', self::Motifs),
            levels: array_combine(array_keys(self::Levels), array_map($level, array_keys(self::Levels), self::Levels)),
            motion: filter_var($values['motion'] ?? true, FILTER_VALIDATE_BOOL),
            sidebar: $oneOf('sidebar', self::Sidebars),
            density: $oneOf('density', self::Densities),
        );
    }

    public static function current(): self
    {
        return self::from((array) config('novaplex-tektite'));
    }

    /** @return array<string, string|int|bool> */
    public function toArray(): array
    {
        return ['light' => $this->light, 'motif' => $this->motif, ...$this->levels, 'motion' => $this->motion, 'sidebar' => $this->sidebar, 'density' => $this->density];
    }

    /** What the canvas needs, see resources/js/glass/engine.ts. */
    public function toJson(): string
    {
        $drawn = ['light', 'motif', 'frost', 'bend', 'tint', 'glow', 'motion'];

        return json_encode(array_intersect_key($this->toArray(), array_flip($drawn)), JSON_THROW_ON_ERROR);
    }

    /**
     * Every shade of one colour. Dark choices are lifted, so text and lines stay readable on dark glass,
     * and the shades Filament fills buttons with are light, so it puts dark text on them.
     *
     * @return array<int, string>
     */
    public static function shades(string $hex): array
    {
        [$light, $chroma, $hue] = sscanf(Color::convertToOklch($hex), 'oklch(%f %f %f)');
        $light = max($light, 0.76);
        $shade = fn (float $l, float $c = 1): string => sprintf('oklch(%.4F %.4F %.3F)', $l, $chroma * $c, $hue);

        return [
            50 => $shade(0.98, 0.15),
            100 => $shade(0.96, 0.3),
            200 => $shade(max(0.93, $light), 0.5),
            300 => $shade(max(0.89, $light), 0.75),
            400 => $shade($light),
            500 => $shade(min(0.97, $light + 0.04), 0.92),
            600 => $shade($light),
            700 => $shade($light - 0.06),
            800 => $shade(0.27, 0.5),
            900 => $shade(0.22, 0.4),
            950 => $shade(0.16, 0.3),
        ];
    }

    /** Colours for the file editor, in the format of Pelican's config/monaco-editor.php. */
    public static function editor(): array
    {
        $rules = [
            'comment' => '8e9199',
            'keyword' => 'd9a6e8',
            'string' => '93d9a8',
            'number' => 'e8c77a',
            'constant' => 'e8c77a',
            'type' => '8fdbe0',
            'key' => '8fb8f0',
            'string.key.json' => '8fb8f0',
            'string.value.json' => '93d9a8',
            'tag' => '8fb8f0',
            'metatag' => 'd9a6e8',
            'variable' => 'ccd0d6',
            'attribute.name' => '8fdbe0',
            'attribute.value' => '93d9a8',
            'delimiter' => 'b0b3ba',
            'invalid' => 'ff9d92',
        ];

        return [
            'base' => 'vs-dark',
            'inherit' => true,
            'rules' => array_map(
                fn (string $token, string $colour) => ['token' => $token, 'foreground' => $colour],
                array_keys($rules),
                $rules,
            ),
            'colors' => [
                'editor.background' => '#0b0c0f',
                'editor.foreground' => '#dcdee2',
                'editor.lineHighlightBackground' => '#ffffff0a',
                'editor.lineHighlightBorder' => '#00000000',
                'editor.selectionBackground' => '#ffffff2e',
                'editorCursor.foreground' => '#ffffff',
                'editorLineNumber.foreground' => '#6b6e77',
                'editorLineNumber.activeForeground' => '#dcdee2',
                'focusBorder' => '#00000000',
                'editorOverviewRuler.border' => '#00000000',
                'editorWidget.background' => '#16181c',
                'editorWidget.border' => '#32353c',
                'minimap.background' => '#0b0c0f',
                'scrollbar.shadow' => '#00000000',
                'scrollbarSlider.background' => '#ffffff24',
                'scrollbarSlider.hoverBackground' => '#ffffff3d',
                'scrollbarSlider.activeBackground' => '#ffffff52',
            ],
        ];
    }
}

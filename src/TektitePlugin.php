<?php

namespace Novaplex\Tektite;

use App\Contracts\Plugins\HasPluginSettings;
use App\Contracts\Plugins\HasTheme;
use App\Filament\Admin\Resources\Plugins\Pages\ListPlugins;
use App\Filament\Components\Forms\Fields\MonacoEditor;
use App\Services\Helpers\ThemeService;
use App\Traits\EnvironmentWriterTrait;
use Filament\Forms\Components\ColorPicker;
use Filament\Forms\Components\Slider;
use Filament\Forms\Components\Toggle;
use Filament\Forms\Components\ToggleButtons;
use Filament\Notifications\Notification;
use Filament\Panel;
use Filament\Schemas\Components\Section;
use Filament\View\PanelsRenderHook;
use Illuminate\Foundation\Vite;
use Illuminate\Foundation\ViteException;

class TektitePlugin implements HasPluginSettings, HasTheme
{
    use EnvironmentWriterTrait;

    private const Id = 'novaplex-tektite';

    public function getId(): string
    {
        return self::Id;
    }

    public function register(Panel $panel): void
    {
        // The glass only exists in dark. Other themes keep the visitor's own choice.
        $panel->darkMode(isForced: fn (): bool => app(ThemeService::class)->isActive(self::Id));
    }

    public function boot(Panel $panel): void
    {
        config(['monaco-editor.themes.' . self::Id => Look::editor()]);

        MonacoEditor::configureUsing(fn (MonacoEditor $editor) => $editor->theme(
            fn (): string => app(ThemeService::class)->isActive(self::Id)
                ? self::Id
                : config('monaco-editor.general.default-theme'),
        ));
    }

    public function getThemeColors(): array
    {
        return [
            'gray' => [
                50 => '#fafafb',
                100 => '#f1f2f4',
                200 => '#dcdee2',
                300 => '#c9ccd2',
                400 => '#b0b3ba',
                500 => '#8e9199',
                600 => '#43464e',
                700 => '#32353c',
                800 => '#24262c',
                900 => '#16181c',
                950 => '#08080a',
            ],
            'primary' => Look::shades(Look::current()->light),
            'info' => Look::shades('#8fb8f0'),
            'success' => Look::shades('#93d9a8'),
            'warning' => Look::shades('#e8c77a'),
            'danger' => Look::shades('#ff9d92'),
        ];
    }

    /** Pelican would load a font named here from another server, so the theme brings its own. */
    public function getThemeFont(): ?string
    {
        return null;
    }

    public function getThemeViteEntry(): ?string
    {
        return $this->script() ? 'plugins/' . self::Id . '/resources/css/theme.css' : null;
    }

    public function getThemeRenderHooks(): array
    {
        return [
            // Blocking, so the first picture already shows the glass.
            PanelsRenderHook::HEAD_END => fn (): string => ($script = $this->script())
                ? sprintf('<script type="module" blocking="render" src="%s"></script>', e($script))
                : '',
            PanelsRenderHook::BODY_START => fn (): string => $this->script()
                ? view(self::Id . '::light', ['look' => Look::current()])->render()
                : '',
        ];
    }

    /**
     * The address of the built script. A panel update or a new Docker container removes the built files
     * until the assets are built again; the panel then shows without the glass instead of failing.
     */
    private function script(): ?string
    {
        try {
            return app(Vite::class)->asset('plugins/' . self::Id . '/resources/js/glass.js');
        } catch (ViteException) {
            return null;
        }
    }

    public function getSettingsFormData(): array
    {
        return Look::current()->toArray();
    }

    public function getSettingsForm(): array
    {
        $text = fn (string $key): string => trans(self::Id . "::settings.$key");
        $level = fn (string $key): Slider => Slider::make($key)
            ->label($text($key))
            ->range(0, 100)
            ->step(5)
            ->fillTrack()
            ->tooltips()
            ->required();
        $choice = fn (string $key, array $options): ToggleButtons => ToggleButtons::make($key)
            ->label($text($key))
            ->options(array_combine($options, array_map(fn (string $option) => $text("options.$option"), $options)))
            ->grouped()
            ->required();

        return [
            Section::make($text('light_section'))->schema([
                // First, because the window focuses its first field, and the colour picker then swallows a click.
                $choice('motif', Look::Motifs),
                ColorPicker::make('light')
                    ->label($text('light'))
                    ->helperText($text('light_help'))
                    ->hex()
                    ->regex('/^#[0-9a-f]{6}$/iD')
                    ->required(),
                $level('glow'),
                Toggle::make('motion')->label($text('motion'))->helperText($text('motion_help')),
            ]),
            Section::make($text('glass_section'))->schema([
                $level('frost'),
                $level('bend')->helperText($text('bend_help')),
                $level('tint')->helperText($text('tint_help')),
                $level('corners')->helperText($text('corners_help')),
            ]),
            Section::make($text('layout_section'))->schema([
                $choice('sidebar', Look::Sidebars),
                $choice('density', Look::Densities),
            ]),
        ];
    }

    public function saveSettings(array $data): void
    {
        $values = [];
        foreach (Look::from($data)->toArray() as $key => $value) {
            $values['NOVAPLEX_TEKTITE_' . strtoupper($key)] = $value;
        }
        $this->writeToEnvironment($values);

        Notification::make()->success()->title(trans(self::Id . '::settings.saved'))->send();

        // A fresh page, so the new look shows at once.
        redirect(ListPlugins::getUrl());
    }
}

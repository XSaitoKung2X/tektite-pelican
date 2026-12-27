{{-- The settings travel with every page; the canvases in #nova-glass stay while Livewire swaps the page. --}}
<style>
    :root {
        --nova-light: {{ $look->light }};
        --nova-corners: {{ $look->levels['corners'] }};
        @if ($look->density === 'compact')
            --spacing: 0.22rem;
        @endif
        @if ($look->sidebar === 'right')
            --nova-side: row-reverse;
        @endif
    }
</style>
<div id="nova-look" data-look="{{ $look->toJson() }}" hidden></div>
<div id="nova-glass" x-persist="novaplex-tektite" aria-hidden="true"></div>

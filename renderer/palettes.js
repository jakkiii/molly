// Colors and names for coats, eyes and keyboard/mouse themes, shared by Molly (pet.js),
// the menu panel (menu.js) and the main process (to check menu choices).
(function (root) {
  const P = {
    // Doodle style: ink = the marker outline color, fur = the colored-in fill, bib = chest ruff,
    // stripe = tabby marks drawn with the marker
    // Optional extras: pattern = "patches", "mottle", "mask" and/or "blaze" (see index.html);
    // earL/earR/tailFur/armFur/lid/patchA/patchB/mask/blaze color those parts (default: fur);
    // spot/spot2 only color the little swatch in the menu.
    COATS: {
      molly: {
        label: 'Molly (brown tabby)',
        ink: '#3a2c22', fur: '#c9a985', bib: '#fbf3e4', paw: '#fbf3e4', tuft: '#3a2c22',
        earIn: '#f0aea6', stripe: '#3a2c22', stripeOp: 1, whisker: '#3a2c22', closedEye: '#3a2c22',
      },
      ginger: {
        label: 'Ginger tabby',
        ink: '#5a2e12', fur: '#f4b27c', bib: '#fff4e6', paw: '#fff4e6', tuft: '#7a3e17',
        earIn: '#f8bcb2', stripe: '#a9561e', stripeOp: 1, whisker: '#5a2e12', closedEye: '#5a2e12',
      },
      cream: {
        label: 'Cream tabby',
        ink: '#5a4630', fur: '#f2dcb4', bib: '#fffaf0', paw: '#fffaf0', tuft: '#a07a50',
        earIn: '#f4b9ae', stripe: '#b88a58', stripeOp: 1, whisker: '#5a4630', closedEye: '#5a4630',
      },
      silver: {
        label: 'Silver tabby',
        ink: '#2d2f33', fur: '#c3c5cb', bib: '#fafafa', paw: '#fafafa', tuft: '#2d2f33',
        earIn: '#efb8bc', stripe: '#2d2f33', stripeOp: 1, whisker: '#2d2f33', closedEye: '#2d2f33',
      },
      blue: {
        label: 'Russian blue',
        ink: '#262b33', fur: '#8d97a6', bib: '#aab3c0', paw: '#aab3c0', tuft: '#262b33',
        earIn: '#c9a3ad', stripe: '#262b33', stripeOp: 0.25, whisker: '#262b33', closedEye: '#262b33',
      },
      black: {
        label: 'Smoky black',
        ink: '#141117', fur: '#4b4552', bib: '#6e6678', paw: '#6e6678', tuft: '#141117',
        earIn: '#9a7584', stripe: '#141117', stripeOp: 0.5, whisker: '#e8e3ee', closedEye: '#e8e3ee',
      },
      white: {
        label: 'Snow white',
        ink: '#4a4038', fur: '#fdfbf7', bib: '#ffffff', paw: '#ffffff', tuft: '#cfc6ba',
        earIn: '#f7c4cc', stripe: '#e0d8cc', stripeOp: 0, whisker: '#4a4038', closedEye: '#4a4038',
      },
      tuxedo: {
        label: 'Tuxedo', pattern: 'blaze', spot: '#fbfaf7',
        ink: '#141117', fur: '#3a3540', bib: '#fbfaf7', paw: '#fbfaf7', blaze: '#fbfaf7', tuft: '#141117',
        earIn: '#c98a96', stripe: '#141117', stripeOp: 0, whisker: '#141117', closedEye: '#e8e3ee',
      },
      orangeWhite: {
        label: 'Orange & white', pattern: 'blaze', spot: '#fffaf2',
        ink: '#5a2e12', fur: '#f2a25f', bib: '#fffaf2', paw: '#fffaf2', blaze: '#fffaf2', tuft: '#7a3e17',
        earIn: '#f8bcb2', stripe: '#b8622a', stripeOp: 1, whisker: '#5a2e12', closedEye: '#5a2e12',
      },
      calico: {
        label: 'Calico', pattern: 'patches', spot: '#ee9a4c', spot2: '#3d3431',
        ink: '#3a2c22', fur: '#fffaf3', bib: '#ffffff', paw: '#ffffff', tuft: '#3a2c22',
        earIn: '#f4b6b0', stripe: '#3a2c22', stripeOp: 0, whisker: '#3a2c22', closedEye: '#3a2c22',
        patchA: '#ee9a4c', patchB: '#3d3431', earL: '#ee9a4c', earR: '#3d3431', tailFur: '#ee9a4c',
      },
      tortie: {
        label: 'Tortoiseshell', pattern: 'patches mottle', spot: '#d9843c', spot2: '#9a5426',
        ink: '#1e1614', fur: '#3b2b27', bib: '#8a5a3a', paw: '#4a3530', tuft: '#1e1614',
        earIn: '#b77f7f', stripe: '#1e1614', stripeOp: 0, whisker: '#ecdfd0', closedEye: '#ecdfd0',
        patchA: '#d9843c', patchB: '#9a5426', earL: '#d9843c',
      },
      siamese: {
        label: 'Siamese', pattern: 'mask', spot: '#6b4c3c',
        ink: '#3a2a22', fur: '#f3e6d0', bib: '#fbf4e6', paw: '#5a4034', tuft: '#3a2a22',
        earIn: '#8a6458', stripe: '#3a2a22', stripeOp: 0, whisker: '#3a2a22', closedEye: '#f3e6d0',
        mask: '#6b4c3c', lid: '#6b4c3c', earL: '#5a4034', earR: '#5a4034', tailFur: '#5a4034',
      },
      ragdoll: {
        label: 'Ragdoll', pattern: 'mask blaze', spot: '#8b7a72',
        ink: '#4a3d38', fur: '#f6efe4', bib: '#ffffff', paw: '#ffffff', tuft: '#4a3d38',
        earIn: '#b98f8f', stripe: '#4a3d38', stripeOp: 0, whisker: '#4a3d38', closedEye: '#f6efe4',
        mask: '#8b7a72', lid: '#8b7a72', blaze: '#ffffff', earL: '#7d6c64', earR: '#7d6c64', tailFur: '#8b7a72',
      },
      lilac: {
        label: 'Lilac dream (fantasy)',
        ink: '#3e2a5c', fur: '#c9b3ee', bib: '#fbf6ff', paw: '#fbf6ff', tuft: '#6a4c9c',
        earIn: '#f5a3cf', stripe: '#8a6cc4', stripeOp: 1, whisker: '#3e2a5c', closedEye: '#3e2a5c',
      },
    },

    EYES: {
      gold: { label: 'Golden (Molly)', color: '#f6c25a' },
      green: { label: 'Green', color: '#a6dc63' },
      blue: { label: 'Blue', color: '#86c8f4' },
      copper: { label: 'Copper', color: '#ec8f48' },
      hazel: { label: 'Hazel', color: '#d2c066' },
    },

    // case = keyboard body, cap = letter keys, mod = modifier keys, accent = Enter and Esc,
    // flash = a pressed key. For the mouse: cap = its body, accent = scroll wheel, flash = a click.
    DEVICES: {
      classic: {
        label: 'Classic black',
        case: '#46464e', caseSide: '#2c2c32', cap: '#f6f1e7', capSide: '#c9c0b0', mod: '#d9d6d0',
        accent: '#f39a2b', accentSide: '#c06f17', flash: '#ffd54a', float: '#fffdf8', legend: '#3a332d',
      },
      navy: {
        label: 'Navy',
        case: '#26324f', caseSide: '#141b2c', cap: '#f6f1e7', capSide: '#c9c0b0', mod: '#d6d8de',
        accent: '#f39a2b', accentSide: '#c06f17', flash: '#ffd54a', float: '#fffdf8', legend: '#26324f',
      },
      sakura: {
        label: 'Sakura pink',
        case: '#f2b8c6', caseSide: '#d48ea0', cap: '#fff4f7', capSide: '#e8c4ce', mod: '#f6dfe5',
        accent: '#f39a2b', accentSide: '#c06f17', flash: '#ffd54a', float: '#fff7f9', legend: '#8a3f55',
      },
      mint: {
        label: 'Mint',
        case: '#9fd8bf', caseSide: '#6fb294', cap: '#f4fffa', capSide: '#c4e6d6', mod: '#dcefe6',
        accent: '#f39a2b', accentSide: '#c06f17', flash: '#ffe45a', float: '#f7fffb', legend: '#2f6b52',
      },
      cream: {
        label: 'Cream',
        case: '#efe7d8', caseSide: '#cdbfa8', cap: '#fffaf2', capSide: '#d9cdb9', mod: '#e8e1d4',
        accent: '#f39a2b', accentSide: '#c06f17', flash: '#ffd54a', float: '#fffdf8', legend: '#3a332d',
      },
      lavender: {
        label: 'Lavender',
        case: '#c5b8ee', caseSide: '#9a8bd0', cap: '#f8f5ff', capSide: '#d6cdf0', mod: '#e4ddf7',
        accent: '#f39a2b', accentSide: '#c06f17', flash: '#ffd54a', float: '#faf8ff', legend: '#4f3f8a',
      },
      purple: { // deep purple case, lilac-white keys, pink accents
        label: 'Purple',
        case: '#6a4c9c', caseSide: '#4a3274', cap: '#f6f0ff', capSide: '#c9b8e6', mod: '#d9c8f4',
        accent: '#f58fcf', accentSide: '#c2629f', flash: '#ffd54a', float: '#fbf8ff', legend: '#4a3274',
      },
      grape: { // purple all over: dark grape case, purple keys, lilac modifiers, yellow accents
        label: 'Grape (all purple)',
        case: '#3e2a5c', caseSide: '#281a3d', cap: '#a07fd6', capSide: '#7656ad', mod: '#cdb6f2',
        accent: '#ffcf4a', accentSide: '#c99a1f', flash: '#f58fcf', float: '#a07fd6', legend: '#ffffff',
      },
      yellow: {
        label: 'Lemon yellow',
        case: '#f6d66b', caseSide: '#d3b04a', cap: '#fffbea', capSide: '#e6d7a6', mod: '#f6ecc4',
        accent: '#f39a2b', accentSide: '#c06f17', flash: '#9be36b', float: '#fffdf2', legend: '#6b5516',
      },
    },

    SOUNDS: {
      clickSound: [['soft', 'Soft'], ['pop', 'Pop'], ['tick', 'Tick'], ['off', 'Off']],
      meowVoice: [['kitten', 'Kitten'], ['molly', 'Molly'], ['deep', 'Big cat']],
      purrVoice: [['soft', 'Soft'], ['deep', 'Deep']],
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = P;
  else root.PALETTES = P;
})(this);

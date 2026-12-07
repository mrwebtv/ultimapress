import * as migration_20261111_152432_initial from './20261111_152432_initial';
import * as migration_20261111_171055_claude_connections from './20261111_171055_claude_connections';
import * as migration_20261111_205754_brand_colours from './20261111_205754_brand_colours';
import * as migration_20261112_235053_add_image_tool from './20261112_235053_add_image_tool';
import * as migration_20261113_002024_design_blocks from './20261113_002024_design_blocks';
import * as migration_20261113_004837_designed_sections from './20261113_004837_designed_sections';
import * as migration_20261114_162748_menu_style from './20261114_162748_menu_style';
import * as migration_20261114_185025_section_templates from './20261114_185025_section_templates';
import * as migration_20261114_193813_builder_widgets from './20261114_193813_builder_widgets';
import * as migration_20261114_211632_base_features from './20261114_211632_base_features';
import * as migration_20261204_222909_store from './20261204_222909_store';
import * as migration_20261204_234118_remove_menu_style from './20261204_234118_remove_menu_style';
import * as migration_20261205_001116_delivery_vat from './20261205_001116_delivery_vat';
import * as migration_20261206_201245_terms_acceptance from './20261206_201245_terms_acceptance';
import * as migration_20261207_095055_subscriptions_memberships from './20261207_095055_subscriptions_memberships';

export const migrations = [
  {
    up: migration_20261111_152432_initial.up,
    down: migration_20261111_152432_initial.down,
    name: '20261111_152432_initial',
  },
  {
    up: migration_20261111_171055_claude_connections.up,
    down: migration_20261111_171055_claude_connections.down,
    name: '20261111_171055_claude_connections',
  },
  {
    up: migration_20261111_205754_brand_colours.up,
    down: migration_20261111_205754_brand_colours.down,
    name: '20261111_205754_brand_colours',
  },
  {
    up: migration_20261112_235053_add_image_tool.up,
    down: migration_20261112_235053_add_image_tool.down,
    name: '20261112_235053_add_image_tool',
  },
  {
    up: migration_20261113_002024_design_blocks.up,
    down: migration_20261113_002024_design_blocks.down,
    name: '20261113_002024_design_blocks',
  },
  {
    up: migration_20261113_004837_designed_sections.up,
    down: migration_20261113_004837_designed_sections.down,
    name: '20261113_004837_designed_sections',
  },
  {
    up: migration_20261114_162748_menu_style.up,
    down: migration_20261114_162748_menu_style.down,
    name: '20261114_162748_menu_style',
  },
  {
    up: migration_20261114_185025_section_templates.up,
    down: migration_20261114_185025_section_templates.down,
    name: '20261114_185025_section_templates',
  },
  {
    up: migration_20261114_193813_builder_widgets.up,
    down: migration_20261114_193813_builder_widgets.down,
    name: '20261114_193813_builder_widgets',
  },
  {
    up: migration_20261114_211632_base_features.up,
    down: migration_20261114_211632_base_features.down,
    name: '20261114_211632_base_features',
  },
  {
    up: migration_20261204_222909_store.up,
    down: migration_20261204_222909_store.down,
    name: '20261204_222909_store',
  },
  {
    up: migration_20261204_234118_remove_menu_style.up,
    down: migration_20261204_234118_remove_menu_style.down,
    name: '20261204_234118_remove_menu_style',
  },
  {
    up: migration_20261205_001116_delivery_vat.up,
    down: migration_20261205_001116_delivery_vat.down,
    name: '20261205_001116_delivery_vat',
  },
  {
    up: migration_20261206_201245_terms_acceptance.up,
    down: migration_20261206_201245_terms_acceptance.down,
    name: '20261206_201245_terms_acceptance',
  },
  {
    up: migration_20261207_095055_subscriptions_memberships.up,
    down: migration_20261207_095055_subscriptions_memberships.down,
    name: '20261207_095055_subscriptions_memberships'
  },
];

import { mount } from "svelte";
import { t } from "./i18n";
import RegionPicker from "./RegionPicker.svelte";

document.title = t.selectRegion;

mount(RegionPicker, { target: document.getElementById("region")! });

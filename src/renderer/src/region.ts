import { mount } from "svelte";
import { translations } from "./i18n/translations.svelte";
import RegionPicker from "./RegionPicker.svelte";

document.title = translations.t.selectRegion;

mount(RegionPicker, { target: document.getElementById("region")! });

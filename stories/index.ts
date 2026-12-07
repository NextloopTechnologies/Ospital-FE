import * as Button from "./Button.stories";
import * as Form from "./Form.stories";
import * as StatusChip from "./StatusChip.stories";
import * as Table from "./Table.stories";
import * as Tabs from "./Tabs.stories";
import * as Toast from "./Toast.stories";
import * as Dialog from "./Dialog.stories";
import type { StoryModule } from "./types";

// Every story file, in the order the gallery shows them. Add new stories here.
export const STORY_MODULES: StoryModule[] = [Button, Form, StatusChip, Table, Tabs, Toast, Dialog] as StoryModule[];

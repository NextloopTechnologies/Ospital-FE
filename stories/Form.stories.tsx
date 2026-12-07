import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup } from "@/components/ui/radio-group";
import { DatePicker2 } from "@/components/DatePicker2";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SAMPLE_PAYERS } from "@/mocks/designSystem";
import type { Meta, StoryObj } from "./types";

const meta: Meta = {
  title: "Form/Fields",
  component: Field,
  description: "Field puts the label above the control and wires helper text and errors for screen readers.",
};
export default meta;

export const TextInput: StoryObj = {
  render: () => (
    <div className="max-w-sm">
      <Field label="Patient name" id="story-name" helper="As printed on the ID card">
        <Input defaultValue="Aarav Sharma" />
      </Field>
    </div>
  ),
};

export const ValidationError: StoryObj = {
  render: () => (
    <div className="max-w-sm">
      <Field label="Mobile number" id="story-mobile" required error="Enter the mobile number: 10 digits">
        <Input defaultValue="98765" />
      </Field>
    </div>
  ),
  note: "The error is announced (role=alert), shown with an icon, and the control gets aria-invalid.",
};

export const Disabled: StoryObj = {
  render: () => (
    <div className="max-w-sm">
      <Field label="UHID" id="story-uhid">
        <Input value="UHID-20484" disabled readOnly />
      </Field>
    </div>
  ),
};

export const MultiLine: StoryObj = {
  render: () => (
    <div className="max-w-sm">
      <Field label="Remarks" id="story-remarks" helper="Visible to the TPA">
        <Textarea placeholder="Add a note" />
      </Field>
    </div>
  ),
};

export const SelectDropdown: StoryObj = {
  render: () => {
    const [value, setValue] = useState<string>();
    return (
      <div className="max-w-sm">
        <Field label="Insurance company" id="story-payer">
          <Select value={value} onValueChange={setValue}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select payer" />
            </SelectTrigger>
            <SelectContent>
              {SAMPLE_PAYERS.map((payer) => (
                <SelectItem key={payer} value={payer}>
                  {payer}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
    );
  },
};

export const Choices: StoryObj = {
  render: () => {
    const [mode, setMode] = useState("cashless");
    const [agreed, setAgreed] = useState(false);
    return (
      <div className="flex max-w-sm flex-col gap-4">
        <RadioGroup
          name="story-mode"
          legend="Admission type"
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "cashless", label: "Cashless" },
            { value: "reimbursement", label: "Reimbursement" },
            { value: "other", label: "Other", disabled: true },
          ]}
        />
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} aria-label="Documents verified" />
          Documents verified
        </label>
      </div>
    );
  },
};

export const DateField: StoryObj = {
  render: () => {
    const [date, setDate] = useState<Date | undefined>();
    return (
      <div className="max-w-xs">
        <DatePicker2 date={date} onChange={setDate} disableFuture placeholder="Admission date" />
      </div>
    );
  },
};

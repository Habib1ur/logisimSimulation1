import type { Circuit } from '../circuit/netlist';
import { buildLogisimClassicXml } from './logisimClassicXmlBuilder';
import type { ExportConfig } from './logisimClassicXmlBuilder';
import { validateLogisimClassicCircuit } from './logisimClassicValidator';
import type { ValidationReport } from './logisimClassicValidator';

export interface ExportResult {
  xmlContent: string;
  report: ValidationReport;
}

export function exportToLogisimClassic271(circuit: Circuit, config: ExportConfig): ExportResult {
  const report = validateLogisimClassicCircuit(circuit);
  const xmlContent = buildLogisimClassicXml(circuit, config);

  return {
    xmlContent,
    report,
  };
}

export function downloadCircFile(xmlContent: string, fileName: string): void {
  const blob = new Blob([xmlContent], { type: 'text/xml;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  
  // Format filename to end with .circ
  let cleanedName = fileName.trim();
  if (!cleanedName) {
    cleanedName = 'circuit';
  }
  if (!cleanedName.toLowerCase().endsWith('.circ')) {
    cleanedName = `${cleanedName}.circ`;
  }
  
  link.setAttribute('download', cleanedName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

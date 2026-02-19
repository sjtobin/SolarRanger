/**
 * Export Service
 * Handles PDF and CSV generation for solar assessment reports
 */

export interface ExportData {
  locationName: string;
  areaHectares: number;
  lat: number;
  lng: number;
  annualRevenue: number;
  paybackYears: number;
  roiPercent: number;
  annualEnergy: number;  // kWh
  co2Savings: number;    // tons
  monthlyEnergy: { month: string; energy: number }[];
  recommendations: string[];
}

/**
 * Generate PDF report from dashboard data
 */
export async function generatePDF(data: ExportData, chartElement?: HTMLElement): Promise<void> {
  // Dynamically import heavy libraries
  const { default: jsPDF } = await import('jspdf');
  const { default: html2canvas } = await import('html2canvas');

  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 15;
  let yPos = 20;

  // Helper for centered text
  const centerText = (text: string, y: number, fontSize: number = 12) => {
    pdf.setFontSize(fontSize);
    const textWidth = pdf.getStringUnitWidth(text) * fontSize / pdf.internal.scaleFactor;
    pdf.text(text, (pageWidth - textWidth) / 2, y);
  };

  // Helper for left-aligned text
  const leftText = (text: string, y: number, fontSize: number = 10) => {
    pdf.setFontSize(fontSize);
    pdf.text(text, margin, y);
  };

  // Header
  pdf.setFont('helvetica', 'bold');
  centerText('SolarScout Solar Assessment Report', yPos, 18);
  yPos += 10;
  
  pdf.setFont('helvetica', 'normal');
  centerText(`Generated: ${new Date().toLocaleDateString()}`, yPos, 10);
  yPos += 15;

  // Site Summary Section
  pdf.setFont('helvetica', 'bold');
  leftText('Site Summary', yPos, 14);
  yPos += 8;
  
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  
  const summaryData = [
    ['Location:', data.locationName],
    ['Area:', `${data.areaHectares.toFixed(2)} hectares`],
    ['Coordinates:', `${data.lat.toFixed(4)}, ${data.lng.toFixed(4)}`],
  ];
  
  summaryData.forEach(([label, value]) => {
    pdf.setFont('helvetica', 'bold');
    pdf.text(label, margin, yPos);
    pdf.setFont('helvetica', 'normal');
    pdf.text(value, margin + 35, yPos);
    yPos += 6;
  });
  yPos += 10;

  // Key Metrics Section
  pdf.setFont('helvetica', 'bold');
  leftText('Key Metrics', yPos, 14);
  yPos += 8;
  
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  
  const metricsData = [
    ['Est. Annual Revenue:', `€${data.annualRevenue.toLocaleString()}`],
    ['Payback Period:', `${data.paybackYears.toFixed(1)} years (ROI: ${data.roiPercent.toFixed(1)}%)`],
    ['Solar Energy Output:', `${(data.annualEnergy / 1000).toFixed(1)} MWh/year`],
    ['CO2 Savings:', `${data.co2Savings.toFixed(1)} tons/year`],
  ];
  
  metricsData.forEach(([label, value]) => {
    pdf.setFont('helvetica', 'bold');
    pdf.text(label, margin, yPos);
    pdf.setFont('helvetica', 'normal');
    pdf.text(value, margin + 50, yPos);
    yPos += 6;
  });
  yPos += 10;

  // Monthly Energy Table
  pdf.setFont('helvetica', 'bold');
  leftText('Monthly Energy Production', yPos, 14);
  yPos += 8;
  
  pdf.setFontSize(9);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Month', margin, yPos);
  pdf.text('Energy (kWh)', margin + 40, yPos);
  yPos += 5;
  
  pdf.setFont('helvetica', 'normal');
  data.monthlyEnergy.forEach(({ month, energy }) => {
    pdf.text(month, margin, yPos);
    pdf.text(energy.toLocaleString(), margin + 40, yPos);
    yPos += 5;
  });
  yPos += 10;

  // Add chart image if element provided
  if (chartElement) {
    try {
      const canvas = await html2canvas(chartElement, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
      });
      const imgData = canvas.toDataURL('image/png');
      const imgWidth = pageWidth - 2 * margin;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      // Check if we need a new page
      if (yPos + imgHeight > pdf.internal.pageSize.getHeight() - 20) {
        pdf.addPage();
        yPos = 20;
      }
      
      pdf.addImage(imgData, 'PNG', margin, yPos, imgWidth, imgHeight);
      yPos += imgHeight + 10;
    } catch (error) {
      console.error('Failed to capture chart:', error);
    }
  }

  // Recommendations Section
  if (data.recommendations.length > 0) {
    if (yPos > pdf.internal.pageSize.getHeight() - 50) {
      pdf.addPage();
      yPos = 20;
    }
    
    pdf.setFont('helvetica', 'bold');
    leftText('Recommendations', yPos, 14);
    yPos += 8;
    
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    data.recommendations.forEach((rec, index) => {
      const lines = pdf.splitTextToSize(`${index + 1}. ${rec}`, pageWidth - 2 * margin);
      lines.forEach((line: string) => {
        pdf.text(line, margin, yPos);
        yPos += 5;
      });
      yPos += 2;
    });
  }

  // Footer
  const pageCount = pdf.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'normal');
    pdf.text(
      `SolarScout - Solar Site Assessment | Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pdf.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }

  // Download
  const filename = `SolarScout_Report_${data.locationName.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
  pdf.save(filename);
}

/**
 * Generate CSV export from dashboard data
 */
export function generateCSV(data: ExportData): void {
  const rows: string[][] = [
    ['SolarScout Solar Assessment Report'],
    [`Generated: ${new Date().toISOString()}`],
    [],
    ['Site Summary'],
    ['Metric', 'Value', 'Unit'],
    ['Location', data.locationName, ''],
    ['Area', data.areaHectares.toFixed(2), 'ha'],
    ['Latitude', data.lat.toFixed(6), ''],
    ['Longitude', data.lng.toFixed(6), ''],
    [],
    ['Key Metrics'],
    ['Metric', 'Value', 'Unit'],
    ['Annual Revenue', data.annualRevenue.toString(), 'EUR'],
    ['Payback Period', data.paybackYears.toFixed(1), 'years'],
    ['ROI', data.roiPercent.toFixed(1), '%'],
    ['Annual Energy', data.annualEnergy.toString(), 'kWh'],
    ['CO2 Savings', data.co2Savings.toFixed(1), 'tons'],
    [],
    ['Monthly Energy Production'],
    ['Month', 'Energy (kWh)'],
    ...data.monthlyEnergy.map(({ month, energy }) => [month, energy.toString()]),
    [],
    ['Recommendations'],
    ...data.recommendations.map((rec, i) => [`${i + 1}. ${rec}`]),
  ];

  // Convert to CSV string
  const csvContent = rows
    .map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\n');

  // Create and download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SolarScout_Data_${data.locationName.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

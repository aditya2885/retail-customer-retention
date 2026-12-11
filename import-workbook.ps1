param([Parameter(Mandatory)][string]$Workbook, [string]$Output = 'transactions.csv')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.IO.Compression;
using System.Xml;
using System.Xml.Linq;
using System.Linq;
using System.Collections.Generic;
using System.Globalization;
public static class RetailImport {
    public static void Convert(string workbook, string output) {
        using (var zip = ZipFile.OpenRead(workbook))
        using (var writer = new StreamWriter(output)) {
            XNamespace ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
            List<string> strings;
            using (var stream = zip.GetEntry("xl/sharedStrings.xml").Open())
                strings = XDocument.Load(stream).Descendants(ns+"si")
                    .Select(item => String.Concat(item.Descendants(ns+"t").Select(t => t.Value))).ToList();
            writer.WriteLine("invoice_no,quantity,invoice_time,unit_price,customer_id");
            using (var stream = zip.GetEntry("xl/worksheets/sheet1.xml").Open())
            using (var reader = XmlReader.Create(stream)) {
                while (reader.Read()) {
                    if (reader.NodeType != XmlNodeType.Element || reader.LocalName != "row") continue;
                    XElement row;
                    using (var subtree = reader.ReadSubtree()) row = XElement.Load(subtree);
                    var values = new Dictionary<char,string>();
                    foreach (var cell in row.Elements(ns+"c")) {
                        char col = ((string)cell.Attribute("r"))[0];
                        if ("ADEFG".IndexOf(col) < 0) continue;
                        string v = (string)cell.Element(ns+"v") ?? "";
                        if ((string)cell.Attribute("t") == "s") v = strings[int.Parse(v)];
                        values[col] = v;
                    }
                    if ((string)row.Attribute("r") == "1") {
                        if (values['A'] != "InvoiceNo" || values['G'] != "CustomerID")
                            throw new InvalidDataException("Expected the UCI Online Retail sheet.");
                        continue;
                    }
                    var date = DateTime.FromOADate(double.Parse(values['E'], CultureInfo.InvariantCulture));
                    string id;
                    values.TryGetValue('G', out id);
                    writer.WriteLine(String.Join(",",values['A'], values['D'],
                        date.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture), values['F'], id));
                }
            }
        }
    }
}
'@ -ReferencedAssemblies $(if ($PSVersionTable.PSEdition -eq 'Core') { @('System.IO.Compression','System.IO.Compression.ZipFile','System.Xml.ReaderWriter','System.Xml.XDocument','System.Private.Xml','System.Private.Xml.Linq','System.Linq','System.Collections','System.Runtime','System.Runtime.Extensions','System.IO.FileSystem','netstandard') } else { @('System.IO.Compression','System.IO.Compression.FileSystem','System.Xml','System.Xml.Linq','System.Core') })
[RetailImport]::Convert((Resolve-Path -LiteralPath $Workbook).Path, $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output))


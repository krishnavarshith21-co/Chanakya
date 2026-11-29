import type { Product } from '@/lib/types';

/**
 * Eight synthetic enterprise catalog products for the CHANAKYA prototype.
 * All financial values are stored in whole dollars and processed via Decimal.js
 * in the deterministic pricing kernel.
 */
export const SEED_PRODUCTS: Product[] = [
  {
    id: 'prod_rack_srv_01',
    name: 'Titan RX-9000 Rack Server',
    category: 'servers',
    description:
      'Dual-socket 4th-gen EPYC rack server with 512 GB DDR5, NVMe RAID-10, and redundant 1600 W PSUs. Ideal for high-density compute and virtualization.',
    listPrice: 72000,
    minPrice: 54000,
    unitCost: 39600,
    stock: 14,
    imageUrl: '/images/products/server.svg',
    bundleEligible: true,
    tags: ['enterprise', 'compute', 'data-center'],
    specs: ['Dual 96-Core EPYC', '512 GB DDR5 ECC', '30.7 TB Gen5 NVMe', 'Dual 1600W Titanium PSU'],
  },
  {
    id: 'prod_gpu_cluster_02',
    name: 'NeuraLink A100 GPU Cluster Node',
    category: 'hardware',
    description:
      '4× NVIDIA A100 80 GB SXM module with NVLink, 2 TB NVMe, and liquid-cooling rail kit for ML training workloads.',
    listPrice: 64000,
    minPrice: 48000,
    unitCost: 35200,
    stock: 8,
    imageUrl: '/images/products/gpu.svg',
    bundleEligible: true,
    tags: ['AI', 'GPU', 'deep-learning'],
    specs: ['4× 80 GB HBM2e', '600 GB/s NVLink', 'Direct Liquid Cooling', '400 GbE InfiniBand'],
  },
  {
    id: 'prod_firewall_03',
    name: 'CyberVault FW-5000 Next-Gen Firewall',
    category: 'hardware',
    description:
      '100 Gbps threat-inspection throughput, zero-trust micro-segmentation, and integrated SIEM connector. 3-year threat-intel subscription included.',
    listPrice: 28000,
    minPrice: 21000,
    unitCost: 15400,
    stock: 22,
    imageUrl: '/images/products/firewall.svg',
    bundleEligible: true,
    tags: ['security', 'networking', 'firewall'],
    specs: ['100 Gbps TLS Inspection', 'FIPS 140-3 HSM', 'Zero-Trust Policy Mesh', '3-Yr Threat Intel'],
  },
  {
    id: 'prod_erp_license_04',
    name: 'Prism ERP Enterprise License (per seat)',
    category: 'software',
    description:
      'Full-suite ERP covering finance, HR, supply-chain, and CRM. Perpetual license with 1-year premium support and quarterly updates.',
    listPrice: 12500,
    minPrice: 8750,
    unitCost: 3500,
    stock: 200,
    imageUrl: '/images/products/software.svg',
    bundleEligible: false,
    tags: ['ERP', 'license', 'business'],
    specs: ['Perpetual Enterprise Seat', 'SOC 2 Type II Audit', 'REST + GraphQL API', '24/7 SLA Support'],
  },
  {
    id: 'prod_nas_05',
    name: 'VaultArray NAS 480 TB',
    category: 'hardware',
    description:
      '24-bay all-flash NAS with inline dedup, erasure coding, and S3-compatible object gateway. Supports 10/25 GbE and NVMe-oF.',
    listPrice: 45000,
    minPrice: 33750,
    unitCost: 24750,
    stock: 11,
    imageUrl: '/images/products/storage.svg',
    bundleEligible: true,
    tags: ['storage', 'NAS', 'data-center'],
    specs: ['480 TB Raw QLC/TLC', 'Inline AES-256-GCM', 'Dual 100 GbE Uplinks', 'Immutable Snapshots'],
  },
  {
    id: 'prod_k8s_support_06',
    name: 'CloudNative Kubernetes Premium Support (annual)',
    category: 'services',
    description:
      '24/7 P1 SLA Kubernetes operations support: cluster health, upgrade planning, CVE patching, and incident response. Up to 50 nodes.',
    listPrice: 36000,
    minPrice: 27000,
    unitCost: 16200,
    stock: 50,
    imageUrl: '/images/products/services.svg',
    bundleEligible: true,
    tags: ['Kubernetes', 'support', 'cloud'],
    specs: ['15-Min P1 Response', 'Dedicated SRE Pod', 'Zero-Downtime Upgrades', 'Up to 50 Nodes'],
  },
  {
    id: 'prod_siem_07',
    name: 'SentinelX SIEM Platform License',
    category: 'software',
    description:
      'Cloud-native SIEM with 1 TB/day ingest, ML anomaly detection, automated playbooks, and 90-day hot retention. Annual subscription.',
    listPrice: 8400,
    minPrice: 6300,
    unitCost: 2500,
    stock: 120,
    imageUrl: '/images/products/siem.svg',
    bundleEligible: false,
    tags: ['SIEM', 'security', 'analytics'],
    specs: ['1 TB/Day Log Ingest', 'SOAR Playbooks', 'MITRE ATT&CK Mapping', '90-Day Hot Retention'],
  },
  {
    id: 'prod_pcie_switch_08',
    name: 'FabricX PCIe Gen5 Composable Switch',
    category: 'hardware',
    description:
      '128-lane PCIe 5.0 fabric switch enabling composable disaggregated infrastructure. Hot-pluggable GPU/NVMe/FPGA attachment with sub-μs latency.',
    listPrice: 19500,
    minPrice: 14625,
    unitCost: 10725,
    stock: 18,
    imageUrl: '/images/products/switch.svg',
    bundleEligible: true,
    tags: ['PCIe', 'composable', 'infrastructure'],
    specs: ['128 PCIe Gen5 Lanes', '< 180 ns Latency', 'CXL 2.0 Ready', 'Redundant Fabric Mgmt'],
  },
];

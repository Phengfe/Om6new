document.addEventListener('DOMContentLoaded', () => {
  // --- STATE ---
  const initialCsvData = `customer_name,parcelSize,product_name,details,unit_price,quantity
ลูกค้า A,M,กางเกงยีนส์,ขากระบอก,1200.00,1
ลูกค้า B,S,ถุงเท้า,ข้อสั้น,150.00,2
ลูกค้า C,L,รองเท้าผ้าใบ,เบอร์ 42,2500.00,1
ลูกค้า A,M,เสื้อยืด,สีขาว,350.00,2
ลูกค้า C,L,เสื้อยืด,สีดำ,350.00,3`;

  let orders = [];
  let rawCsv = '';
  let history = [];
  let redoHistory = [];
  let activeTab = 'customer_summary';
  let editingOrder = null;
  let editingProduct = null;
  let editingCustomer = null;
  let selectedOrderIds = new Set();

  // --- DOM ELEMENTS ---
  const headerContainer = document.getElementById('header-container');
  const tabsContainer = document.getElementById('tabs-container');
  const csvViewerContainer = document.getElementById('csv-viewer-container');
  const contentContainer = document.getElementById('content-container');
  const editOrderModal = document.getElementById('edit-order-modal');
  const editProductModal = document.getElementById('edit-product-modal');
  const editCustomerModal = document.getElementById('edit-customer-modal');

  // --- ICONS (as string constants) ---
  const UploadIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>`;
  const DownloadIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>`;
  const AddIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>`;
  const EditIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L15.232 5.232z" /></svg>`;
  const ChevronDownIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" /></svg>`;
  const DeleteIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>`;
  const CloseIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>`;
  const ChevronRightIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 mr-2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>`;
  const UndoIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>`;
  const RedoIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>`;
  const PrintIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5 4v3H4a2 2 0 00-2 2v6a2 2 0 002 2h12a2 2 0 002-2V9a2 2 0 00-2-2h-1V4a2 2 0 00-2-2H7a2 2 0 00-2 2zm8 0H7v3h6V4zm0 8H7V9h6v3z" clip-rule="evenodd" /></svg>`;
  const CheckIcon = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" /></svg>`;

  // --- CORE LOGIC ---
  const parseCsv = (csvText) => {
    if (!csvText || typeof csvText.trim() !== 'string' || !csvText.trim()) return [];
    const lines = csvText.trim().split('\n');
    const headerLine = lines.shift()?.trim();
    if (!headerLine) return [];

    const header = headerLine.split(',').map(h => h.trim());
    const dataLines = lines.filter(line => line.trim() && line.trim() !== headerLine);

    const rawItems = dataLines.map((line) => {
      const values = line.split(',');
      const item = {};
      header.forEach((key, i) => { item[key] = values[i]?.trim() || ''; });
      return item;
    });

    const groupedByCustomer = rawItems.reduce((acc, item, index) => {
      const customerName = item.customer_name;
      if (!customerName) return acc;

      if (!acc[customerName]) {
        acc[customerName] = {
          id: `customer-${Date.now()}-${Math.random()}`,
          customerName,
          parcelSize: item.parcelSize === '*' ? 'N/A' : item.parcelSize,
          products: [],
        };
      }
      
      const quantity = parseInt(item.quantity, 10);
      const unitPrice = parseFloat(item.unit_price);

      acc[customerName].products.push({
        id: `product-${Date.now()}-${index}`,
        name: item.product_name,
        details: item.details === '*' ? '' : item.details,
        quantity: isNaN(quantity) || item.quantity === '*' ? 1 : quantity,
        unitPrice: isNaN(unitPrice) ? 0 : unitPrice,
      });
      return acc;
    }, {});

    return Object.values(groupedByCustomer);
  };

  const generateCsv = (updatedOrders) => {
    const header = 'customer_name,parcelSize,product_name,details,unit_price,quantity';
    const rows = updatedOrders.flatMap(order => 
      order.products.map(product => 
        [
          order.customerName,
          order.parcelSize,
          product.name,
          product.details || '*',
          product.unitPrice.toFixed(2),
          product.quantity
        ].join(',')
      )
    );
    return [header, ...rows].join('\n');
  };

  // --- HISTORY/UNDO/REDO LOGIC ---
  const pushToHistory = () => {
    const lastState = history.length > 0 ? history[history.length - 1] : null;
    if (lastState && lastState.rawCsv === rawCsv) return;
    history.push({ orders, rawCsv });
    redoHistory = [];
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    redoHistory.unshift({ orders, rawCsv });
    const lastState = history.pop();
    orders = lastState.orders;
    rawCsv = lastState.rawCsv;
    render();
  };

  const handleRedo = () => {
    if (redoHistory.length === 0) return;
    history.push({ orders, rawCsv });
    const nextState = redoHistory.shift();
    orders = nextState.orders;
    rawCsv = nextState.rawCsv;
    render();
  };

  // --- RENDER FUNCTIONS ---
  const render = () => {
    renderTabs();
    renderCsvViewer();
    renderContent();
  };

  const renderHeader = () => {
    headerContainer.innerHTML = `
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200">
        <h1 class="text-3xl font-bold text-slate-800">ตัวจัดการออเดอร์ (CSV)</h1>
        <div class="flex items-center gap-3 mt-4 sm:mt-0">
          <input type="file" accept=".csv" id="file-input" class="hidden" />
          <button id="upload-btn" class="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 font-semibold border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-50 transition">
            ${UploadIcon}
            เลือกไฟล์ CSV
          </button>
          <button id="download-btn" class="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 font-semibold border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-50 transition">
            ${DownloadIcon}
            ดาวน์โหลด CSV
          </button>
        </div>
      </div>
    `;
  };

  const renderTabs = () => {
    const tabItems = [
      { id: 'customer_summary', label: 'สรุปออเดอร์ลูกค้า' },
      { id: 'product_summary', label: 'สรุปตามสินค้า' },
      { id: 'manage_customers', label: 'จัดการลูกค้า' },
      { id: 'manage_products', label: 'จัดการสินค้า' },
    ];
    tabsContainer.innerHTML = `
      <div class="bg-slate-100 p-1.5 rounded-xl flex items-center gap-2">
        ${tabItems.map(tab => `
          <button
            data-tab-id="${tab.id}"
            class="tab-btn w-full text-center px-4 py-2 rounded-lg font-semibold transition-colors duration-200 ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-600 hover:bg-slate-200'
            }"
          >
            ${tab.label}
          </button>
        `).join('')}
      </div>
    `;
  };

  const renderCsvViewer = () => {
      const isOpen = csvViewerContainer.querySelector('.csv-content')?.style.display !== 'none';
      csvViewerContainer.innerHTML = `
        <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div id="csv-toggle" class="w-full flex justify-between items-center p-4 text-left font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer" role="button" tabindex="0" aria-expanded="${isOpen}">
            <span>ข้อมูล CSV ดิบ (Live Sync)</span>
            <div class="flex items-center">
              <button id="csv-clear-btn" class="text-sm font-medium text-red-600 hover:text-red-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mr-3 px-2 py-1 rounded-md hover:bg-red-50" aria-label="Clear CSV data" ${!rawCsv ? 'disabled' : ''}>
                เคลียร์
              </button>
              <div class="transform transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}">${ChevronDownIcon}</div>
            </div>
          </div>
          <div class="p-4 border-t border-slate-200 csv-content" style="display: ${isOpen ? 'block' : 'none'};">
            <textarea id="csv-textarea" class="w-full h-48 p-3 font-mono text-sm text-slate-900 bg-slate-100 border border-slate-300 rounded-md resize-y focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="วางข้อมูล CSV ของคุณที่นี่..." aria-label="Raw CSV Input">${rawCsv}</textarea>
          </div>
        </div>
      `;
  };
  
  const renderContent = () => {
    switch (activeTab) {
      case 'customer_summary': renderCustomerSummary(); break;
      case 'product_summary': renderProductSummary(); break;
      case 'manage_customers': renderManageCustomers(); break;
      case 'manage_products': renderManageProducts(); break;
      default: contentContainer.innerHTML = '';
    }
  };

  const createUndoRedoButtons = (canUndo, canRedo) => `
    <div class="flex items-center gap-3">
        <button id="undo-btn" ${!canUndo ? 'disabled' : ''} class="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 font-semibold border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-50 transition disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Undo last action">
            ${UndoIcon} Undo
        </button>
        <button id="redo-btn" ${!canRedo ? 'disabled' : ''} class="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 font-semibold border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-50 transition disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Redo last action">
            ${RedoIcon} Redo
        </button>
    </div>
  `;
  
  // --- VIEW RENDERERS ---
  const renderCustomerSummary = () => {
    const allSelected = orders.length > 0 && selectedOrderIds.size === orders.length;
    contentContainer.innerHTML = `
      <div class="flex justify-between items-center mt-8 mb-6">
        <div class="flex items-center gap-4">
            <h2 class="text-3xl font-bold text-slate-800">สรุปออเดอร์ลูกค้า</h2>
            ${createUndoRedoButtons(history.length > 0, redoHistory.length > 0)}
        </div>
      </div>
      <div class="flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div class="flex items-center gap-4">
          <div class="flex items-center">
            <div class="relative flex items-center justify-center h-5 w-5">
              <input id="select-all" type="checkbox" class="sr-only peer" ${allSelected ? 'checked' : ''} ${orders.length === 0 ? 'disabled' : ''} aria-label="Select all orders"/>
              <label for="select-all" class="absolute top-0 left-0 h-5 w-5 rounded border-2 transition-colors ${orders.length === 0 ? 'bg-slate-100 border-slate-200' : 'bg-white border-slate-300 hover:border-slate-400 peer-checked:border-slate-500 cursor-pointer'}" aria-hidden="true"></label>
              <span class="absolute text-slate-600 opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none">${CheckIcon}</span>
            </div>
            <label for="select-all" class="ml-3 text-sm font-medium text-slate-700 ${orders.length > 0 ? 'cursor-pointer' : 'cursor-default'}">
              ${allSelected ? 'ยกเลิกการเลือกทั้งหมด' : 'เลือกทั้งหมด'} (${selectedOrderIds.size}/${orders.length})
            </label>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <button id="print-selected-btn" ${selectedOrderIds.size === 0 ? 'disabled' : ''} class="flex items-center gap-2 px-4 py-2 bg-indigo-100 text-indigo-700 font-semibold rounded-lg hover:bg-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-75 transition disabled:opacity-50 disabled:cursor-not-allowed">
            ${PrintIcon} พิมพ์รายการที่เลือก
          </button>
          <button id="create-order-btn" class="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-75 transition">
            ${AddIcon} สร้างออเดอร์ใหม่
          </button>
        </div>
      </div>
      <div class="space-y-6">
        ${orders.map(order => createCustomerOrderCardHTML(order)).join('')}
      </div>
    `;
  };

  const createCustomerOrderCardHTML = (order) => {
    const isSelected = selectedOrderIds.has(order.id);
    const total = order.products.reduce((sum, p) => sum + (p.unitPrice * p.quantity), 0);
    return `
      <div class="bg-white rounded-xl shadow-md overflow-hidden transition-all duration-200 ${isSelected ? 'shadow-lg ring-2 ring-indigo-500' : 'hover:shadow-lg'}" data-order-id="${order.id}">
        <div class="flex items-start p-6">
          <div class="flex-shrink-0 pt-2">
            <label class="relative flex items-center justify-center h-5 w-5 cursor-pointer group">
              <input type="checkbox" class="order-checkbox sr-only peer" ${isSelected ? 'checked' : ''} data-order-id="${order.id}" />
              <span class="absolute top-0 left-0 h-5 w-5 rounded bg-white border-2 border-slate-300 group-hover:border-slate-400 peer-checked:border-slate-500 transition-colors" aria-hidden="true"></span>
              <span class="absolute text-slate-600 opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none">${CheckIcon}</span>
            </label>
          </div>
          <div class="ml-5 flex-grow">
            <div class="flex justify-between items-start">
              <div>
                <h3 class="text-2xl font-bold text-indigo-600">${order.customerName}</h3>
                <p class="text-sm text-slate-500 mt-1">Parcel Size: ${order.parcelSize}</p>
              </div>
              <div class="flex items-center gap-4">
                <button class="print-single-btn flex items-center gap-2 text-sm text-slate-600 font-semibold hover:text-slate-800 transition" aria-label="Print order" data-order-id="${order.id}">${PrintIcon} ปริ้น</button>
                <button class="edit-order-btn flex items-center gap-2 text-sm text-indigo-600 font-semibold hover:text-indigo-800 transition" data-order-id="${order.id}">${EditIcon} แก้ไข</button>
              </div>
            </div>
            <div class="mt-6 flow-root"><div class="-mx-6"><div class="inline-block min-w-full align-middle">
              <table class="min-w-full divide-y divide-slate-200">
                <thead class="bg-slate-50">
                  <tr>
                    <th scope="col" class="py-3.5 pl-6 pr-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Product</th>
                    <th scope="col" class="px-3 py-3.5 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Quantity</th>
                    <th scope="col" class="px-3 py-3.5 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Unit Price</th>
                    <th scope="col" class="pl-3 pr-6 py-3.5 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Subtotal</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 bg-white">
                  ${order.products.map(p => `
                    <tr key="${p.id}">
                      <td class="whitespace-nowrap py-4 pl-6 pr-3 text-sm"><div class="font-medium text-slate-900">${p.name}</div><div class="text-slate-500">${p.details}</div></td>
                      <td class="whitespace-nowrap px-3 py-4 text-sm text-slate-500 text-right">${p.quantity}</td>
                      <td class="whitespace-nowrap px-3 py-4 text-sm text-slate-500 text-right">$${p.unitPrice.toFixed(2)}</td>
                      <td class="whitespace-nowrap pl-3 pr-6 py-4 text-sm font-medium text-slate-700 text-right">$${(p.quantity * p.unitPrice).toFixed(2)}</td>
                    </tr>
                  `).join('')}
                </tbody>
                <tfoot class="bg-slate-50">
                  <tr>
                    <th scope="row" colspan="3" class="py-3 pl-6 pr-3 text-right text-sm font-semibold text-slate-700">Total</th>
                    <td class="pl-3 pr-6 py-3 text-right text-sm font-semibold text-slate-900">$${total.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div></div></div>
          </div>
        </div>
      </div>
    `;
  };

  const renderProductSummary = () => {
    const productSummary = orders.reduce((acc, order) => {
        order.products.forEach(product => {
            const { name, details, quantity } = product;
            if (!acc[name]) acc[name] = { totalQuantity: 0, variations: {} };
            const detailKey = details || 'N/A';
            if (!acc[name].variations[detailKey]) acc[name].variations[detailKey] = { subtotal: 0, customers: [] };
            acc[name].totalQuantity += quantity;
            acc[name].variations[detailKey].subtotal += quantity;
            acc[name].variations[detailKey].customers.push({ customerName: order.customerName, quantity });
        });
        return acc;
    }, {});
    const sortedProductNames = Object.keys(productSummary).sort((a, b) => a.localeCompare(b, 'th'));
    const header = `<div class="flex justify-between items-center mb-6"><h2 class="text-3xl font-bold text-slate-800">สรุปตามสินค้า</h2>${createUndoRedoButtons(history.length > 0, redoHistory.length > 0)}</div>`;

    if (sortedProductNames.length === 0) {
        contentContainer.innerHTML = `${header}<div class="text-center py-12 text-slate-500 bg-white rounded-xl shadow-md"><h2 class="text-2xl font-bold">ไม่มีข้อมูลสินค้า</h2><p class="mt-2">อัปโหลดไฟล์ CSV หรือเพิ่มออเดอร์เพื่อดูสรุปตามสินค้า</p></div>`;
        return;
    }
    contentContainer.innerHTML = `
      <div class="mt-8">${header}
        <div class="space-y-6">
          ${sortedProductNames.map(productName => {
            const productData = productSummary[productName];
            const sortedVariations = Object.keys(productData.variations).sort((a, b) => a.localeCompare(b, 'th'));
            return `<div class="bg-white rounded-xl shadow-md overflow-hidden transition-shadow hover:shadow-lg"><div class="p-6">
              <div class="flex justify-between items-center">
                <h3 class="text-xl font-bold text-indigo-600">${productName}</h3>
                <p class="text-sm text-slate-600 font-semibold">Total Quantity: <span class="text-slate-900 font-bold">${productData.totalQuantity}</span></p>
              </div>
              <div class="mt-4">
              ${sortedVariations.map((variationName, index) => {
                const variationData = productData.variations[variationName];
                return `<div class="py-4 ${index > 0 ? 'border-t border-slate-200' : ''}">
                  <div class="flex justify-between items-start">
                    <h4 class="text-md font-semibold text-slate-700">${variationName}</h4>
                    <p class="text-sm text-slate-500 text-right shrink-0 ml-4">Subtotal: <span class="font-medium text-slate-700">${variationData.subtotal}</span></p>
                  </div>
                  <div class="mt-2 pl-2 space-y-1">
                    ${variationData.customers.map(c => `<div class="flex items-center text-sm text-slate-600">${ChevronRightIcon}<span>${c.customerName} - Qty: ${c.quantity}</span></div>`).join('')}
                  </div>
                </div>`;
              }).join('')}
              </div>
            </div></div>`;
          }).join('')}
        </div>
      </div>
    `;
  };

  const renderManageCustomers = () => {
    const customerMap = new Map();
    orders.forEach(order => {
      if (!customerMap.has(order.customerName)) {
        customerMap.set(order.customerName, { name: order.customerName, parcelSize: order.parcelSize });
      }
    });
    const uniqueCustomers = Array.from(customerMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'th'));
    const header = `<div class="flex justify-between items-center mb-6"><h2 class="text-3xl font-bold text-slate-800">จัดการลูกค้า</h2>${createUndoRedoButtons(history.length > 0, redoHistory.length > 0)}</div>`;
    
    if (uniqueCustomers.length === 0) {
        contentContainer.innerHTML = `${header}<div class="py-12 text-center bg-white rounded-xl shadow-md"><h2 class="text-2xl font-bold text-slate-700">ไม่มีข้อมูลลูกค้า</h2><p class="text-slate-500 mt-2">อัปโหลดไฟล์ CSV หรือสร้างออเดอร์เพื่อดูรายการลูกค้า</p></div>`;
        return;
    }
    contentContainer.innerHTML = `<div class="mt-8">${header}
      <div class="bg-white rounded-xl shadow-md overflow-hidden"><div class="overflow-x-auto"><div class="inline-block min-w-full align-middle">
        <table class="min-w-full divide-y divide-slate-200">
          <thead class="bg-slate-50">
            <tr>
              <th scope="col" class="py-3.5 pl-6 pr-3 text-left text-sm font-semibold text-slate-600">ชื่อลูกค้า</th>
              <th scope="col" class="px-3 py-3.5 text-left text-sm font-semibold text-slate-600">Parcel Size</th>
              <th scope="col" class="relative py-3.5 pl-3 pr-6"><span class="sr-only">การดำเนินการ</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            ${uniqueCustomers.map(customer => `
              <tr data-customer-name="${customer.name}">
                <td class="whitespace-nowrap py-4 pl-6 pr-3 text-sm font-medium text-slate-900">${customer.name}</td>
                <td class="whitespace-nowrap px-3 py-4 text-sm text-slate-500">${customer.parcelSize || '-'}</td>
                <td class="relative whitespace-nowrap py-4 pl-3 pr-6 text-right text-sm font-medium">
                  <button class="edit-customer-btn flex items-center gap-1 text-indigo-600 hover:text-indigo-900" data-customer-name="${customer.name}">${EditIcon} แก้ไข</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div></div></div>
    </div>`;
  };

  const renderManageProducts = () => {
    const productMap = new Map();
    orders.forEach(order => {
      order.products.forEach(product => {
        const key = `${product.name}|${product.details}|${product.unitPrice}`;
        if (!productMap.has(key)) productMap.set(key, product);
      });
    });
    const uniqueProducts = Array.from(productMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'th'));
    const header = `<div class="flex justify-between items-center mb-6"><h2 class="text-3xl font-bold text-slate-800">จัดการสินค้า</h2>${createUndoRedoButtons(history.length > 0, redoHistory.length > 0)}</div>`;
    
    if (uniqueProducts.length === 0) {
        contentContainer.innerHTML = `${header}<div class="py-12 text-center bg-white rounded-xl shadow-md"><h2 class="text-2xl font-bold text-slate-700">ไม่มีข้อมูลสินค้า</h2><p class="text-slate-500 mt-2">อัปโหลดไฟล์ CSV หรือสร้างออเดอร์เพื่อดูรายการสินค้า</p></div>`;
        return;
    }
    contentContainer.innerHTML = `<div class="mt-8">${header}
      <div class="bg-white rounded-xl shadow-md overflow-hidden"><div class="overflow-x-auto"><div class="inline-block min-w-full align-middle">
        <table class="min-w-full divide-y divide-slate-200">
          <thead class="bg-slate-50">
            <tr>
              <th scope="col" class="py-3.5 pl-6 pr-3 text-left text-sm font-semibold text-slate-600">ชื่อสินค้า</th>
              <th scope="col" class="px-3 py-3.5 text-left text-sm font-semibold text-slate-600">รายละเอียด</th>
              <th scope="col" class="pl-3 pr-6 py-3.5 text-right text-sm font-semibold text-slate-600">ราคาต่อหน่วย</th>
              <th scope="col" class="relative py-3.5 pl-3 pr-6"><span class="sr-only">การดำเนินการ</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            ${uniqueProducts.map(product => `
              <tr data-product-key="${product.name}|${product.details}|${product.unitPrice}">
                <td class="whitespace-nowrap py-4 pl-6 pr-3 text-sm font-medium text-slate-900">${product.name}</td>
                <td class="whitespace-nowrap px-3 py-4 text-sm text-slate-500">${product.details || '-'}</td>
                <td class="whitespace-nowrap pl-3 pr-6 py-4 text-sm text-slate-500 text-right">$${product.unitPrice.toFixed(2)}</td>
                <td class="relative whitespace-nowrap py-4 pl-3 pr-6 text-right text-sm font-medium">
                  <button class="edit-product-btn flex items-center gap-1 text-indigo-600 hover:text-indigo-900" data-product-key="${product.name}|${product.details}|${product.unitPrice}">${EditIcon} แก้ไข</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div></div></div>
    </div>`;
  };

  // --- EVENT HANDLERS ---
  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      pushToHistory();
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        rawCsv = text;
        orders = parseCsv(text);
        render();
      };
      reader.readAsText(file);
    }
  };

  const handleRawCsvChange = (csvText) => {
    rawCsv = csvText;
    try {
      orders = parseCsv(csvText);
      renderContent(); // Only re-render content to avoid cursor jump in textarea
    } catch (error) {
      console.error("Error parsing CSV:", error);
    }
  };

  const handleDownloadCsv = () => {
    const csvContent = generateCsv(orders);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'orders_export.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleSaveOrder = (orderToSave) => {
    const originalOrder = editingOrder;
    let currentOrders = [...orders];

    pushToHistory();

    const isExistingOrder = originalOrder && currentOrders.some(o => o.id === originalOrder.id);

    if (isExistingOrder) {
      if (originalOrder.customerName !== orderToSave.customerName) {
        const oldName = originalOrder.customerName;
        const newName = orderToSave.customerName;
        currentOrders = currentOrders.map(o => o.customerName === oldName ? { ...o, customerName: newName } : o);
      }
      const productNameChanges = new Map();
      orderToSave.products.forEach(updatedProduct => {
        const originalProduct = originalOrder.products.find(p => p.id === updatedProduct.id);
        if (originalProduct && originalProduct.name && originalProduct.name !== updatedProduct.name) {
          productNameChanges.set(originalProduct.name, updatedProduct.name);
        }
      });
      if (productNameChanges.size > 0) {
        currentOrders = currentOrders.map(order => ({
          ...order,
          products: order.products.map(product => {
            const newName = productNameChanges.get(product.name);
            return newName ? { ...product, name: newName } : product;
          }),
        }));
      }
      currentOrders = currentOrders.map(o => (o.id === orderToSave.id ? orderToSave : o));
    } else {
      currentOrders.push(orderToSave);
    }

    orders = currentOrders;
    rawCsv = generateCsv(currentOrders);
    closeEditOrderModal();
    render();
  };
  
  const handleSaveProduct = (updatedProduct) => {
    if (!editingProduct) return;
    pushToHistory();
    const { name: originalName, details: originalDetails, unitPrice: originalUnitPrice } = editingProduct;

    const updatedOrders = orders.map(order => ({
      ...order,
      products: order.products.map(p => {
        if (p.name === originalName && p.details === originalDetails && p.unitPrice === originalUnitPrice) {
          return { ...p, name: updatedProduct.name, details: updatedProduct.details, unitPrice: updatedProduct.unitPrice };
        }
        return p;
      })
    }));

    orders = updatedOrders;
    rawCsv = generateCsv(updatedOrders);
    closeEditProductModal();
    render();
  };

  const handleSaveCustomer = (updatedCustomer) => {
    if (!editingCustomer) return;
    pushToHistory();
    const originalName = editingCustomer.name;

    const updatedOrders = orders.map(order => {
      if (order.customerName === originalName) {
        return { ...order, customerName: updatedCustomer.name, parcelSize: updatedCustomer.parcelSize };
      }
      return order;
    });

    orders = updatedOrders;
    rawCsv = generateCsv(updatedOrders);
    closeEditCustomerModal();
    render();
  };
  
  const handleToggleOrderSelection = (orderId) => {
    if (selectedOrderIds.has(orderId)) {
      selectedOrderIds.delete(orderId);
    } else {
      selectedOrderIds.add(orderId);
    }
    renderCustomerSummary();
  };

  const handleToggleSelectAllOrders = () => {
    if (selectedOrderIds.size === orders.length) {
      selectedOrderIds.clear();
    } else {
      selectedOrderIds = new Set(orders.map(o => o.id));
    }
    renderCustomerSummary();
  };
  
  const generatePrintContentForMultipleOrders = (ordersToPrint) => {
    const singleOrderCardFragment = (order) => `
      <div class="order-card">
        <h1 class="customer-name">${order.customerName}</h1>
        <p class="parcel-size">Parcel Size: ${order.parcelSize}</p>
        <div class="separator"></div>
        <table>
          <thead><tr><th>Product</th><th class="text-right">Quantity</th><th class="text-right">Unit Price</th></tr></thead>
          <tbody>${order.products.map(p => `<tr><td><div class="product-name">${p.name}</div>${p.details ? `<div class="product-details">${p.details}</div>` : ''}</td><td class="text-right">${p.quantity}</td><td class="text-right">$${p.unitPrice.toFixed(2)}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;

    const isMultiColumn = ordersToPrint.length > 1;
    let ordersHtml = '';
    if (isMultiColumn) {
      let rowsHtml = '';
      for (let i = 0; i < ordersToPrint.length; i += 2) {
        rowsHtml += `<div class="print-row"><div class="print-col">${singleOrderCardFragment(ordersToPrint[i])}</div><div class="print-col">${ordersToPrint[i + 1] ? singleOrderCardFragment(ordersToPrint[i + 1]) : ''}</div></div>`;
      }
      ordersHtml = `<div class="print-container">${rowsHtml}</div>`;
    } else if (ordersToPrint.length === 1) {
      ordersHtml = `<div class="print-container">${singleOrderCardFragment(ordersToPrint[0])}</div>`;
    }

    return `<html><head><title>Customer Orders</title><style>
            @media print { body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
            body { font-family: sans-serif; margin: 1rem; color: #111827; background-color: white; }
            ${isMultiColumn ? `.print-container .print-row { display: flex; border-bottom: 1px dashed #d1d5db; } .print-container .print-row:last-child { border-bottom: none; } .print-container .print-col { box-sizing: border-box; flex: 1 1 50%; min-width: 0; padding: 1.5rem; } .print-container .print-col:first-child { border-right: 1px dashed #d1d5db; }` : `.print-container .order-card { padding: 1.5rem; }`}
            .order-card { box-sizing: border-box; break-inside: avoid; page-break-inside: avoid; } .customer-name { font-size: 1.25rem; font-weight: 700; color: #4338ca; margin: 0; } .parcel-size { font-size: 0.875rem; color: #6b7280; margin-top: 0.25rem; margin-bottom: 0.75rem; } .separator { border-top: 1px solid #e5e7eb; margin-bottom: 0.75rem; }
            table { width: 100%; border-collapse: collapse; font-size: 0.875rem; } th, td { padding: 0.25rem 0; text-align: left; vertical-align: top; } thead th { padding-bottom: 0.5rem; border-bottom: 1px solid #e5e7eb; } th { font-weight: 500; color: #6b7280; font-size: 0.875rem; }
            .product-name { color: #111827; word-break: break-word; } .product-details { font-size: 0.75rem; color: #6b7280; } .text-right { text-align: right; }
          </style></head><body>${ordersHtml}</body></html>`;
  };

  const handlePrintSelectedOrders = () => {
      const ordersToPrint = orders.filter(o => selectedOrderIds.has(o.id));
      if (ordersToPrint.length === 0) {
          alert("Please select at least one order to print.");
          return;
      }
      printOrders(ordersToPrint);
  };
  
  const printOrders = (ordersToPrint) => {
    const printContent = generatePrintContentForMultipleOrders(ordersToPrint);
    const printWindow = window.open('', '', 'height=800,width=800');
    if (printWindow) {
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
    } else {
        alert('Please allow pop-ups for this website to print orders.');
    }
  };


  // --- MODAL LOGIC ---
  const getUniqueProducts = () => {
    const productMap = new Map();
    orders.forEach(order => {
      order.products.forEach(product => {
        const key = `${product.name}|${product.details}|${product.unitPrice}`;
        if (!productMap.has(key)) productMap.set(key, product);
      });
    });
    return Array.from(productMap.values());
  };

  const openEditOrderModal = (order) => {
    editingOrder = order;
    const allProducts = getUniqueProducts();
    const uniqueProductNames = Array.from(new Set(allProducts.map(p => p.name))).sort((a, b) => a.localeCompare(b, 'th'));

    let modalState;
    if (order) {
        modalState = { ...order, products: order.products.map(p => ({ ...p, isSelect: false })) };
    } else {
        modalState = { id: `customer-${Date.now()}`, customerName: '', parcelSize: '', products: [{ id: `product-${Date.now()}`, name: '', details: '', quantity: 1, unitPrice: 0, isSelect: false }] };
    }
    
    const renderSingleProductRowHTML = (product, index) => `
        <div key="${product.id}" class="grid grid-cols-12 gap-3 items-end p-4 bg-slate-50 rounded-lg border border-slate-200" data-product-index="${index}">
            <div class="col-span-12 sm:col-span-5">
                <label class="block text-xs font-medium text-slate-600">Product Name</label>
                ${product.isSelect ? `
                    <select data-field="name" class="product-input mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 h-10" required>
                        <option value="" disabled ${product.name === '' ? 'selected' : ''}>-- เลือกสินค้า --</option>
                        ${uniqueProductNames.map(name => `<option value="${name}" ${product.name === name ? 'selected' : ''}>${name}</option>`).join('')}
                    </select>` : `
                    <input list="product-list" type="text" value="${product.name}" data-field="name" class="product-input mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 h-10" required />
                `}
            </div>
            <div class="col-span-12 sm:col-span-3"><label class="block text-xs font-medium text-slate-600">Details</label><input type="text" value="${product.details}" data-field="details" class="product-input mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 h-10" /></div>
            <div class="col-span-4 sm:col-span-1"><label class="block text-xs font-medium text-slate-600">Qty</label><input type="number" value="${product.quantity}" data-field="quantity" class="product-input mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-right h-10" /></div>
            <div class="col-span-5 sm:col-span-2"><label class="block text-xs font-medium text-slate-600">Price</label><input type="number" step="0.01" value="${product.unitPrice}" data-field="unitPrice" class="product-input mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-right h-10" /></div>
            <div class="col-span-3 sm:col-span-1 text-right"><button type="button" class="remove-product-btn text-red-500 hover:text-red-700 p-2 rounded-full hover:bg-red-100">${DeleteIcon}</button></div>
        </div>
    `;

    const renderProducts = (products) => products.map((product, index) => renderSingleProductRowHTML(product, index)).join('');

    const updateModalContent = () => {
        editOrderModal.innerHTML = `
            <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
                <div class="flex justify-between items-center p-6 border-b border-slate-200">
                    <h2 class="text-2xl font-bold text-slate-800">${order ? 'แก้ไขออเดอร์' : 'สร้างออเดอร์ใหม่'}</h2>
                    <button id="close-order-modal-btn" class="text-slate-400 hover:text-slate-600">${CloseIcon}</button>
                </div>
                <form id="edit-order-form" class="flex-grow overflow-y-auto p-6 space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div><label for="customerName" class="block text-sm font-medium text-slate-700">ชื่อลูกค้า</label><input type="text" id="customerName" value="${modalState.customerName}" class="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" required /></div>
                        <div><label for="parcelSize" class="block text-sm font-medium text-slate-700">Parcel Size</label><input type="text" id="parcelSize" value="${modalState.parcelSize}" class="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" /></div>
                    </div>
                    <div>
                        <h3 class="text-lg font-semibold text-slate-800 mb-2">สินค้า</h3>
                        <div id="modal-products-container" class="space-y-4">
                            <datalist id="product-list">${uniqueProductNames.map(name => `<option value="${name}"></option>`).join('')}</datalist>
                            ${renderProducts(modalState.products)}
                        </div>
                        <div class="mt-4 flex items-center gap-4">
                            <button type="button" id="add-product-text-btn" class="flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800">${AddIcon} พิมพ์เพิ่มสินค้า</button>
                            <button type="button" id="add-product-select-btn" class="flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800">${AddIcon} เลือกเพิ่มสินค้า</button>
                        </div>
                    </div>
                </form>
                <div class="flex justify-end gap-3 p-6 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                    <button type="button" id="cancel-order-modal-btn" class="px-4 py-2 bg-white text-slate-700 font-semibold border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50">ยกเลิก</button>
                    <button type="submit" form="edit-order-form" class="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-700">บันทึก</button>
                </div>
            </div>
        `;
    };

    updateModalContent();
    editOrderModal.classList.remove('hidden');

    const form = document.getElementById('edit-order-form');
    
    const handleProductChange = (index, field, value) => {
        const product = modalState.products[index];
        product[field] = value;
        if (field === 'name') {
            const matchedProduct = allProducts.find(p => p.name === value);
            if (matchedProduct) {
                product.details = matchedProduct.details;
                product.unitPrice = matchedProduct.unitPrice;
                // Re-render only the affected product row
                const container = document.querySelector(`[data-product-index='${index}']`);
                if(container) container.outerHTML = renderSingleProductRowHTML(product, index);
            }
        }
    };
    
    const addProduct = (isSelect) => {
        modalState.products.push({ id: `product-${Date.now()}`, name: '', details: '', quantity: '1', unitPrice: '0', isSelect });
        document.getElementById('modal-products-container').innerHTML = renderProducts(modalState.products);
    };

    const removeProduct = (index) => {
        modalState.products.splice(index, 1);
        document.getElementById('modal-products-container').innerHTML = renderProducts(modalState.products);
    };

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const finalOrder = {
            ...modalState,
            customerName: document.getElementById('customerName').value,
            parcelSize: document.getElementById('parcelSize').value,
            products: modalState.products.map(p => ({
                ...p,
                quantity: parseInt(p.quantity, 10) || 0,
                unitPrice: parseFloat(p.unitPrice) || 0,
            }))
        };
        handleSaveOrder(finalOrder);
    });
    
    editOrderModal.addEventListener('change', (e) => {
        if (e.target.classList.contains('product-input')) {
            const productRow = e.target.closest('[data-product-index]');
            if (productRow) {
                const index = productRow.dataset.productIndex;
                const field = e.target.dataset.field;
                handleProductChange(parseInt(index, 10), field, e.target.value);
            }
        }
    });

    editOrderModal.addEventListener('click', (e) => {
        const target = e.target.closest('button');
        if (!target) return;
        if (target.id === 'add-product-text-btn') addProduct(false);
        if (target.id === 'add-product-select-btn') addProduct(true);
        if (target.classList.contains('remove-product-btn')) {
            const productRow = target.closest('[data-product-index]');
            if (productRow) {
                const index = productRow.dataset.productIndex;
                removeProduct(parseInt(index, 10));
            }
        }
    });
  };

  const closeEditOrderModal = () => {
    editingOrder = null;
    editOrderModal.classList.add('hidden');
    editOrderModal.innerHTML = '';
  };
  
  const openEditProductModal = (product) => {
    editingProduct = product;
    editProductModal.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col">
        <div class="flex justify-between items-center p-6 border-b border-slate-200"><h2 class="text-2xl font-bold text-slate-800">แก้ไขสินค้า</h2><button id="close-product-modal-btn" class="text-slate-400 hover:text-slate-600">${CloseIcon}</button></div>
        <form id="edit-product-form">
          <div class="p-6 space-y-4">
            <div><label for="productName" class="block text-sm font-medium text-slate-700">ชื่อสินค้า</label><input type="text" id="productName" value="${product.name}" class="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" required /></div>
            <div><label for="productDetails" class="block text-sm font-medium text-slate-700">รายละเอียด</label><input type="text" id="productDetails" value="${product.details}" class="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" /></div>
            <div><label for="unitPrice" class="block text-sm font-medium text-slate-700">ราคาต่อหน่วย</label><div class="relative mt-1"><div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3"><span class="text-slate-500 sm:text-sm">$</span></div><input type="number" id="unitPrice" step="0.01" value="${product.unitPrice}" class="block w-full pl-7 pr-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" required /></div></div>
          </div>
          <div class="flex justify-end gap-3 p-6 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
            <button type="button" id="cancel-product-modal-btn" class="px-4 py-2 bg-white text-slate-700 font-semibold border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50">ยกเลิก</button>
            <button type="submit" class="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-700">บันทึก</button>
          </div>
        </form>
      </div>`;
    editProductModal.classList.remove('hidden');
    document.getElementById('edit-product-form').addEventListener('submit', (e) => {
        e.preventDefault();
        handleSaveProduct({
            ...product,
            name: document.getElementById('productName').value,
            details: document.getElementById('productDetails').value,
            unitPrice: parseFloat(document.getElementById('unitPrice').value) || 0,
        });
    });
  };

  const closeEditProductModal = () => {
    editingProduct = null;
    editProductModal.classList.add('hidden');
    editProductModal.innerHTML = '';
  };

  const openEditCustomerModal = (customer) => {
    editingCustomer = customer;
    editCustomerModal.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col">
        <div class="flex justify-between items-center p-6 border-b border-slate-200"><h2 class="text-2xl font-bold text-slate-800">แก้ไขข้อมูลลูกค้า</h2><button id="close-customer-modal-btn" class="text-slate-400 hover:text-slate-600">${CloseIcon}</button></div>
        <form id="edit-customer-form">
          <div class="p-6 space-y-4">
            <div><label for="customerName" class="block text-sm font-medium text-slate-700">ชื่อลูกค้า</label><input type="text" id="customerName" value="${customer.name}" class="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" required /></div>
            <div><label for="parcelSize" class="block text-sm font-medium text-slate-700">Parcel Size</label><input type="text" id="parcelSize" value="${customer.parcelSize}" class="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-slate-900 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" /></div>
          </div>
          <div class="flex justify-end gap-3 p-6 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
            <button type="button" id="cancel-customer-modal-btn" class="px-4 py-2 bg-white text-slate-700 font-semibold border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50">ยกเลิก</button>
            <button type="submit" class="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-700">บันทึก</button>
          </div>
        </form>
      </div>`;
    editCustomerModal.classList.remove('hidden');
    document.getElementById('edit-customer-form').addEventListener('submit', (e) => {
      e.preventDefault();
      handleSaveCustomer({
        name: document.getElementById('customerName').value,
        parcelSize: document.getElementById('parcelSize').value,
      });
    });
  };

  const closeEditCustomerModal = () => {
    editingCustomer = null;
    editCustomerModal.classList.add('hidden');
    editCustomerModal.innerHTML = '';
  };


  // --- INITIALIZATION ---
  const init = () => {
    // Set initial data
    rawCsv = initialCsvData;
    orders = parseCsv(initialCsvData);

    // Initial render
    renderHeader();
    render();

    // Attach global event listeners
    headerContainer.addEventListener('click', (e) => {
        const target = e.target.closest('button');
        if (!target) return;
        if (target.id === 'upload-btn') document.getElementById('file-input').click();
        if (target.id === 'download-btn') handleDownloadCsv();
    });
    headerContainer.addEventListener('change', (e) => {
        if (e.target.id === 'file-input') handleFileChange(e);
    });

    tabsContainer.addEventListener('click', (e) => {
      const tabButton = e.target.closest('.tab-btn');
      if (tabButton && tabButton.dataset.tabId) {
        activeTab = tabButton.dataset.tabId;
        render();
      }
    });

    csvViewerContainer.addEventListener('click', (e) => {
        const toggle = e.target.closest('#csv-toggle');
        const clearBtn = e.target.closest('#csv-clear-btn');
        if (clearBtn) {
            e.stopPropagation();
            handleRawCsvChange('');
            renderCsvViewer(); // Rerender to disable button
        } else if (toggle) {
            const content = csvViewerContainer.querySelector('.csv-content');
            if (content) {
                const isOpen = content.style.display !== 'none';
                content.style.display = isOpen ? 'none' : 'block';
                toggle.setAttribute('aria-expanded', String(!isOpen));
                toggle.querySelector('svg').parentElement.classList.toggle('rotate-180', !isOpen);
            }
        }
    });
    csvViewerContainer.addEventListener('input', (e) => {
        if(e.target.id === 'csv-textarea') handleRawCsvChange(e.target.value);
    });
    csvViewerContainer.addEventListener('focusin', (e) => {
        if(e.target.id === 'csv-textarea') pushToHistory();
    });

    contentContainer.addEventListener('click', (e) => {
        const target = e.target.closest('button, input, label');
        if (!target) return;

        // Undo/Redo
        if (target.id === 'undo-btn') handleUndo();
        if (target.id === 'redo-btn') handleRedo();

        // Customer Summary controls
        if (target.id === 'create-order-btn') openEditOrderModal(null);
        if (target.id === 'select-all' || target.htmlFor === 'select-all') handleToggleSelectAllOrders();
        if (target.id === 'print-selected-btn') handlePrintSelectedOrders();

        // Customer Card controls
        const orderCard = e.target.closest('[data-order-id]');
        if (orderCard) {
            const orderId = orderCard.dataset.orderId;
            if (e.target.closest('.edit-order-btn')) openEditOrderModal(orders.find(o => o.id === orderId));
            if (e.target.closest('.print-single-btn')) printOrders([orders.find(o => o.id === orderId)]);
            if (e.target.classList.contains('order-checkbox')) handleToggleOrderSelection(orderId);
        }

        // Manage Customers controls
        const editCustomerBtn = e.target.closest('.edit-customer-btn');
        if(editCustomerBtn) {
            const customerName = editCustomerBtn.dataset.customerName;
            const customerMap = new Map(orders.map(o => [o.customerName, {name: o.customerName, parcelSize: o.parcelSize}]));
            openEditCustomerModal(customerMap.get(customerName));
        }

        // Manage Products controls
        const editProductBtn = e.target.closest('.edit-product-btn');
        if(editProductBtn) {
            const productKey = editProductBtn.dataset.productKey;
            const [name, details, price] = productKey.split('|');
            const product = getUniqueProducts().find(p => p.name === name && p.details === details && String(p.unitPrice) === price);
            if(product) openEditProductModal(product);
        }
    });

    // Modal close buttons
    editOrderModal.addEventListener('click', e => {
      const target = e.target.closest('button');
      if (target && (target.id === 'close-order-modal-btn' || target.id === 'cancel-order-modal-btn')) closeEditOrderModal();
    });
    editProductModal.addEventListener('click', e => {
      const target = e.target.closest('button');
      if (target && (target.id === 'close-product-modal-btn' || target.id === 'cancel-product-modal-btn')) closeEditProductModal();
    });
    editCustomerModal.addEventListener('click', e => {
      const target = e.target.closest('button');
      if (target && (target.id === 'close-customer-modal-btn' || target.id === 'cancel-customer-modal-btn')) closeEditCustomerModal();
    });
  };

  init();
});
import React, { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, X, Calendar, Eye } from "lucide-react";
import { createPortal } from "react-dom";

interface KpiCardProps {
  title: string;
  value: string;
  change: string;
  changeType: "positive" | "negative";
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  detailedData?: any;
  onCardClick?: () => void;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  change,
  changeType,
  icon: Icon,
  description,
  detailedData,
  onCardClick,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [modalContainer, setModalContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (showModal) {
      // Create a container for the modal
      const container = document.createElement('div');
      container.style.position = 'fixed';
      container.style.top = '0';
      container.style.left = '0';
      container.style.width = '100%';
      container.style.height = '100%';
      container.style.zIndex = '9999';
      document.body.appendChild(container);
      setModalContainer(container);

      return () => {
        document.body.removeChild(container);
        setModalContainer(null);
      };
    }
  }, [showModal]);

  const handleCardClick = () => {
    if (detailedData) {
      setShowModal(true);
    }
    if (onCardClick) {
      onCardClick();
    }
  };



  return (
    <>
      <div 
        className={`bg-white rounded-lg border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer relative group ${
          detailedData ? 'hover:shadow-lg' : ''
        }`}
        onClick={handleCardClick}
      >
        {/* Eye Icon for Breakdown */}
        {detailedData && (
          <div className="absolute top-2 right-2">
            <Eye className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:drop-shadow-lg transition-all duration-300" />
          </div>
        )}
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-900 to-blue-950 rounded-lg flex items-center justify-center">
              <Icon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-600 font-['-apple-system',_BlinkMacSystemFont,_'Segoe_UI',_Roboto,_sans-serif]">{title}</p>
              <p className="text-2xl font-bold text-slate-900 font-['-apple-system',_BlinkMacSystemFont,_'Segoe_UI',_Roboto,_sans-serif]">{value}</p>
            </div>
          </div>
          {change && (
            <div className="text-right">
              <div className={`flex items-center gap-1 text-sm font-medium ${
                changeType === "positive" ? "text-green-600" : "text-red-600"
              }`}>
                {changeType === "positive" ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                {change}
              </div>
              {description && <p className="text-xs text-slate-500">{description}</p>}
            </div>
          )}
        </div>
      </div>

      {/* Full Screen Modal */}
      {showModal && detailedData && modalContainer && createPortal(
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4" 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999
          }}
          onClick={() => setShowModal(false)}
        >
          <div 
            className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto relative" 
            style={{ 
              maxHeight: '90vh', 
              margin: 'auto',
              transform: 'translateY(0)',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Floating Close Button */}
            <button
              onClick={() => setShowModal(false)}
              className="fixed top-4 right-4 z-[10000] bg-white rounded-full p-2 shadow-lg hover:bg-gray-100 transition-colors"
              style={{ position: 'fixed', top: '1rem', right: '1rem' }}
            >
              <X className="w-6 h-6 text-gray-600" />
            </button>
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <Calendar className="w-6 h-6 text-blue-600" />
                <h2 className="text-xl font-semibold text-slate-900 font-['-apple-system',_BlinkMacSystemFont,_'Segoe_UI',_Roboto,_sans-serif]">{title} Analysis</h2>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6">
              {/* Summary Cards */}
              {detailedData.summaryCards && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  {detailedData.summaryCards.map((card: any, index: number) => {
                    const colorSchemes = [
                      { bg: "from-blue-50 to-blue-100", border: "border-blue-200", text: "text-blue-600", value: "text-blue-900" },
                      { bg: "from-green-50 to-green-100", border: "border-green-200", text: "text-green-600", value: "text-green-900" },
                      { bg: "from-purple-50 to-purple-100", border: "border-purple-200", text: "text-purple-600", value: "text-purple-900" },
                      { bg: "from-orange-50 to-orange-100", border: "border-orange-200", text: "text-orange-600", value: "text-orange-900" },
                      { bg: "from-pink-50 to-pink-100", border: "border-pink-200", text: "text-pink-600", value: "text-pink-900" },
                      { bg: "from-indigo-50 to-indigo-100", border: "border-indigo-200", text: "text-indigo-600", value: "text-indigo-900" }
                    ];
                    const colorScheme = colorSchemes[index % colorSchemes.length];
                    
                    return (
                      <div key={index} className={`bg-gradient-to-r ${colorScheme.bg} rounded-lg p-4 border ${colorScheme.border}`}>
                        <h3 className={`text-sm font-medium ${colorScheme.text} mb-1`}>{card.title}</h3>
                        <p className={`text-2xl font-bold ${colorScheme.value}`}>{card.value}</p>
                        <p className="text-xs text-slate-500 mt-1">{card.period}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Data Table */}
              {detailedData.tableData && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">Monthly Breakdown</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse table-fixed">
                      <thead>
                        <tr className="bg-slate-50">
                          {detailedData.tableHeaders?.map((header: string, index: number) => (
                            <th key={index} className="text-left p-3 text-sm font-medium text-slate-700 border-b border-slate-200" style={{ width: `${100 / (detailedData.tableHeaders?.length || 1)}%` }}>
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {detailedData.tableData?.map((row: any, index: number) => (
                          <tr key={index} className="border-b border-slate-100 hover:bg-slate-50">
                            {Object.values(row).map((cell: any, cellIndex: number) => (
                              <td key={cellIndex} className="p-3 text-sm text-slate-900" style={{ width: `${100 / (detailedData.tableHeaders?.length || 1)}%` }}>
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Key Insights */}
              {detailedData.insights && (
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">Key Insights</h3>
                  <ul className="space-y-2">
                    {detailedData.insights.map((insight: string, index: number) => (
                      <li key={index} className="text-sm text-slate-700 flex items-start gap-2">
                        <div className="w-1.5 h-1.5 bg-blue-600 rounded-full mt-2 flex-shrink-0"></div>
                        {insight}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Footer */}
              <div className="mt-6 pt-4 border-t border-slate-200">
                <p className="text-xs text-slate-500">
                  Data period: {detailedData.dataPeriod || "2022-2025"}
                </p>
              </div>
            </div>
          </div>
        </div>,
        modalContainer
      )}
    </>
  );
}; 
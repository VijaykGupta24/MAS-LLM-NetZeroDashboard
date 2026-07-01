/**
 * AnalyzerPage — Wraps the existing EE Measures analyzer.
 * Preserves the original NZEB Building Analyzer as-is.
 */

import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import AnalyticsPanel from '../components/AnalyticsPanel';
import EPIMeter from '../components/EPIMeter';
import { calculateSavings, Selections } from '../utils/calculations';

const AnalyzerPage: React.FC = () => {
  const [selections, setSelections] = useState<Selections>({
    selectedOrientation: '',
    selectedWall: '',
    selectedRoof: '',
    selectedGlass: '',
    selectedShading: '',
    selectedLighting: '',
    selectedAirConditioning: '',
    selectedPartitionWall: '',
    wwr: 40,
    externalWindowOpening: 20,
    setpointTemperature: 24,
  });

  const [openStates, setOpenStates] = useState({
    orientationOpen: false,
    wallOpen: false,
    roofOpen: false,
    glassOpen: false,
    shadingOpen: false,
    lightingOpen: false,
    airConditioningOpen: false,
    partitionWallOpen: false,
  });

  const options = {
    shadingOptions: [
      { name: 'No Shading', icon: '/icons/no shading.svg' },
      { name: '3 Ft Shading', icon: '/icons/3ft shading.svg' },
      { name: '5 Ft Shading', icon: '/icons/5ft shading.svg' },
    ],
    airConditioningOptions: [
      { name: '3 Star AC', icon: '/icons/threestar.svg' },
      { name: '5 Star AC', icon: '/icons/fivestar.svg' },
    ],
    lightingOptions: [
      { name: 'LED', icon: '/icons/led.svg' },
      { name: 'CFL', icon: '/icons/cfl.svg' },
    ],
    glassOptions: [
      { name: 'Glass(5mm)', icon: '/icons/glass5.svg' },
      { name: 'Toughened Glass', icon: '/icons/toughened.svg' },
      { name: 'Double Glazing(12mm)', icon: '/icons/double glazing.svg' },
    ],
    roofOptions: [
      { name: 'RRC', icon: '/icons/rrc.svg' },
      { name: 'RRC + Foam Concrete', icon: '/icons/rrcfoam.svg' },
      { name: 'RRC + Marble', icon: '/icons/rrcmarble.svg' },
      { name: 'RRC + Insulation + Tile', icon: '/icons/rrcintile.svg' },
      { name: 'RRC + Insulation', icon: '/icons/rrcins.svg' },
    ],
    wallOptions: [
      { name: 'Fly Ash Brick', icon: '/icons/flyash.svg' },
      { name: 'Fly Ash + Insulation', icon: '/icons/flyins.svg' },
      { name: 'Hollow Brick', icon: '/icons/hollow.svg' },
      { name: 'AAC + Insulation', icon: '/icons/aacins.svg' },
      { name: 'Red Brick', icon: '/icons/red brick.svg' },
      { name: 'Concrete Brick', icon: '/icons/concrete.svg' },
      { name: 'AAC Block', icon: '/icons/aac.svg' },
    ],
    partitionWallOptions: [
      { name: 'Fly Ash Brick', icon: '/icons/flyash.svg' },
      { name: 'AAC', icon: '/icons/aac.svg' },
      { name: 'Red Brick', icon: '/icons/red brick.svg' },
    ],
    orientationOptions: [
      { name: 'North', icon: '/icons/north.svg' },
      { name: 'South', icon: '/icons/south.svg' },
      { name: 'East', icon: '/icons/east.svg' },
      { name: 'West', icon: '/icons/west.svg' },
    ],
  };

  const { energySavings, co2Savings, currentEpi, pct } = calculateSavings(selections);

  const handleSelect = (key: keyof Selections, value: string | number) => {
    setSelections(prev => ({ ...prev, [key]: value }));
  };

  const handleBestCombination = () => {
    setSelections({
      selectedOrientation: 'North',
      selectedWall: 'AAC + Insulation',
      selectedRoof: 'RRC + Insulation',
      selectedGlass: 'Double Glazing(12mm)',
      selectedShading: '5 Ft Shading',
      selectedLighting: 'LED',
      selectedAirConditioning: '5 Star AC',
      selectedPartitionWall: 'AAC',
      wwr: 20,
      externalWindowOpening: 50,
      setpointTemperature: 26,
    });
    setOpenStates({
      orientationOpen: false, wallOpen: false, roofOpen: false, glassOpen: false,
      shadingOpen: false, lightingOpen: false, airConditioningOpen: false, partitionWallOpen: false,
    });
  };

  const handleResetBaseline = () => {
    setSelections({
      selectedOrientation: '', selectedWall: '', selectedRoof: '', selectedGlass: '',
      selectedShading: '', selectedLighting: '', selectedAirConditioning: '', selectedPartitionWall: '',
      wwr: 40, externalWindowOpening: 20, setpointTemperature: 24,
    });
    setOpenStates({
      orientationOpen: false, wallOpen: false, roofOpen: false, glassOpen: false,
      shadingOpen: false, lightingOpen: false, airConditioningOpen: false, partitionWallOpen: false,
    });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 min-h-[calc(100vh-8rem)]">
      {/* Sidebar */}
      <div className="w-full lg:w-80 bg-white rounded-2xl p-6 shadow-lg flex-shrink-0 max-h-[80vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Select EE Measures</h2>
        <Sidebar
          options={options}
          selections={selections}
          openStates={openStates}
          setOpenStates={setOpenStates}
          handleSelect={handleSelect}
          handleBestCombination={handleBestCombination}
          handleResetBaseline={handleResetBaseline}
        />
      </div>

      {/* Right content */}
      <div className="flex-1 flex flex-col gap-6 min-w-0">
        {/* Top: Building viz + Analytics */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Building */}
          <div className="flex-1 bg-white rounded-2xl shadow-lg border border-gray-200 flex flex-col overflow-hidden">
            <div className="h-14 border-b border-gray-200 flex items-center px-6 bg-gray-50">
              <h2 className="text-lg font-semibold text-gray-700">Building Visualization</h2>
            </div>
            <div className="flex-1 bg-white p-6 flex items-center justify-center min-h-[300px]">
              <img
                src="/icons/building.svg"
                alt="Building 3D Visualization"
                className="max-w-full max-h-full object-contain"
              />
            </div>
          </div>

          <AnalyticsPanel energySavings={energySavings} co2Savings={co2Savings} />
        </div>

        {/* Bottom EPI */}
        <EPIMeter currentEpi={currentEpi} savingsPercentage={pct} baselineValue={150} />
      </div>
    </div>
  );
};

export default AnalyzerPage;
